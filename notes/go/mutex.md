---
date: 2026-08-23
concepts: Concurrency
---

# Go sync.Mutex

> Go's `sync.Mutex` is a compact adaptive lock. It begins with an atomic fast path, spins briefly when useful, and parks the goroutine only under sustained contention. It is neither a pure spinlock nor a simple sleeping lock. Checked against Go 1.26.

## Questions this answers

- What is in a `Mutex`, and what does the state word encode?
  - A `Mutex` wraps an internal mutex made of `state int32` and `sema uint32`, plus a `noCopy` marker for `go vet`. In `state`, bit 0 is `locked`, bit 1 is `woken`, bit 2 is `starving`, and the upper bits count waiters; `sema` is the runtime semaphore used to park and wake goroutines.
- What does an uncontended `Lock` cost, and what happens when it is contended?
  - An uncontended `Lock` is one atomic compare-and-swap from 0 to locked, with no queue, scheduler operation or system call. When contended, the goroutine may spin briefly if the owner is expected to release soon, otherwise it increments the waiter count and parks on the mutex semaphore.
- What is the difference between normal and starvation mode?
  - In normal mode a woken waiter competes with newly arriving goroutines, which may win (barging); this favors throughput. After a waiter fails to acquire for about one millisecond, the mutex switches to starvation mode: ownership is handed directly to the front waiter and new arrivals queue at the back, which protects fairness and tail latency.
- How does the runtime park and wake waiters without losing a wakeup?
  - The address of `sema` identifies a queue of `sudog` entries in the runtime semaphore table, and waiters park on it with `gopark`. The runtime semaphore is a reliable sleep and wakeup mechanism, so a wakeup is not lost when `Unlock` races with a goroutine preparing to sleep.
- What does a mutex guarantee under the memory model?
  - For calls `n < m`, the n-th `Unlock` synchronizes before the m-th successful `Lock`. A successful `TryLock` counts as a `Lock`, and a failed `TryLock` establishes no happens-before edge.
- How do you find mutex contention in production?
  - Enable the mutex profile with `runtime.SetMutexProfileFraction` and read `/debug/pprof/mutex`, which attributes time spent waiting for contended mutexes. The block profile (`runtime.SetBlockProfileRate`) covers more blocking operations; either profile shows contention sites, so pair it with code inspection and execution traces.

## Notes

### Internal representation

Current Go exposes a public wrapper around `internal/sync.Mutex`:

```go
type Mutex struct {
	_  noCopy
	mu internal_sync.Mutex
}

type internalMutex struct {
	state int32
	sema  uint32
}
```

`noCopy` helps `go vet` detect accidental copying. The effective synchronization state is held in two 32-bit words.

#### State word

```text
31                                     3  2          1       0
┌───────────────────────────────────────┬───────────┬───────┬───────┐
│            waiter count               │ starving  │ woken │ locked│
└───────────────────────────────────────┴───────────┴───────┴───────┘
```

- `locked`: the mutex is held.
- `woken`: one waiter has already been awakened, preventing redundant wakeups.
- `starving`: ownership should be handed directly to queued waiters.
- Upper bits: number of waiting goroutines.
- `sema`: runtime semaphore used to park and awaken goroutines.

### Lock fast path

The uncontended path is a single atomic compare-and-swap:

```go
func (m *Mutex) Lock() {
	if atomic.CompareAndSwapInt32(&m.state, 0, mutexLocked) {
		return
	}
	m.lockSlow()
}
```

```text
state = 0
   │
   │ CAS 0 → locked
   ▼
lock acquired
```

No queue, scheduler operation, or system call is needed.

### Contended lock path

```mermaid
flowchart TD
	L["Lock called"] --> CAS["CAS state: 0 → locked"]
	CAS -->|success| OWN["Enter critical section"]
	CAS -->|failure| SPIN{"Runtime says spinning is useful?"}
	SPIN -->|yes| RETRY["Spin briefly and retry"]
	RETRY --> CAS
	SPIN -->|no| QUEUE["Increment waiter count"]
	QUEUE --> PARK["Park goroutine on mutex semaphore"]
	PARK --> WAKE["Unlock wakes or hands off to waiter"]
	WAKE --> MODE{"Starvation mode?"}
	MODE -->|no| CAS
	MODE -->|yes| OWN
```

#### Active spinning

Before sleeping, the goroutine may spin briefly when the runtime predicts that the owner will release the lock soon and parallel execution is available. Spinning avoids parking and rescheduling costs for short critical sections. It is disabled in starvation mode.

#### Parking

If spinning fails, the goroutine:

1. Atomically increments the waiter count.
2. Calls the runtime semaphore acquire operation.
3. Is represented by a runtime `sudog`.
4. Is placed in a wait queue.
5. Is parked with `gopark`.

Parking suspends the goroutine, not necessarily its operating-system thread. The scheduler can use that thread to run another goroutine. See [Go Scheduler (GMP)](scheduler-gmp.md).

### Normal and starvation modes

#### Normal mode

Waiters are queued approximately FIFO, but a woken waiter does not immediately own the mutex. It competes with newly arriving goroutines:

```text
Unlock wakes waiter
        │
        ▼
Old waiter ─────┐
                ├──► race to acquire mutex
New goroutine ──┘
```

New arrivals are already running and may acquire the lock first. This barging behavior improves throughput.

#### Starvation mode

If a waiter fails to acquire the mutex for approximately one millisecond, it can switch the mutex into starvation mode:

```text
Normal mode:     unlock → wake waiter → waiter competes
Starvation mode: unlock ──────────────► direct ownership handoff
```

In starvation mode:

- Ownership is handed directly to the waiter at the front.
- New arrivals do not spin or steal the mutex.
- New arrivals join the back of the queue.
- The unlocking goroutine may yield its processor time slice to the waiter.

The mutex returns to normal mode when the receiving waiter is the final waiter or waited for less than one millisecond.

**Normal mode** prioritizes throughput. **Starvation mode** protects fairness and tail latency.

### Unlock path

```go
func (m *Mutex) Unlock() {
	new := atomic.AddInt32(&m.state, -mutexLocked)
	if new != 0 {
		m.unlockSlow(new)
	}
}
```

If the resulting state is zero, no waiter exists and unlocking is finished. Otherwise:

- Normal mode wakes one waiter, which competes for ownership.
- Starvation mode directly hands ownership to the next waiter.
- Unlocking an already-unlocked mutex produces a fatal runtime error.

### Runtime semaphore queues

The `sema` field does not directly contain a queue. Its address identifies a queue maintained by the runtime:

```text
Mutex.sema address
        │ hash
        ▼
runtime semaphore table
        │
        ▼
tree entry for this address
        │
        ▼
sudog → sudog → sudog
  G1       G2       G3
```

The runtime semaphore is best understood as a reliable sleep/wakeup mechanism. It prevents a wakeup from being lost when `Unlock` races with a goroutine preparing to sleep.

### Complete mental model

```text
Lock:
    atomic CAS
       ↓ failure
    short adaptive spin
       ↓ failure
    register as waiter
       ↓
    park goroutine
       ↓
    wake and compete, or receive direct handoff

Unlock:
    atomically clear locked bit
       ↓
    no waiters → return
    normal mode → wake one
    starvation mode → direct handoff
```

Go's mutex is therefore neither a pure spinlock nor a simple sleeping lock. It dynamically combines atomic acquisition, active spinning, scheduler parking, competitive wake-up, and fair handoff.

### Memory-model guarantees

For calls `n < m`, the n-th `Unlock` **synchronizes before** the m-th successful `Lock`. A successful `TryLock` is equivalent to `Lock` for synchronization. A failed `TryLock` establishes no happens-before edge at all. See [Go Memory Model](memory-model.md#core-synchronization-edges).

### Profiling contention

- The mutex profile attributes time spent waiting for contended mutexes. Configure sampling with `runtime.SetMutexProfileFraction` and inspect `/debug/pprof/mutex`.
- The block profile covers a broader set of blocking operations. Configure it with `runtime.SetBlockProfileRate`.
- A profile identifies contention sites, not automatically oversized critical sections. Pair it with code inspection and execution traces.

## Gotchas

### Ownership and copying

A mutex is not associated with a goroutine, so one goroutine may lock it and another may unlock it. That is occasionally useful for handoff protocols, but ordinary code should keep ownership obvious.

A `Mutex` must not be copied after first use. Use pointer receivers for structs that contain one. `go vet` flags most accidental copies through the `noCopy` marker.

## Interview drills

- What does an uncontended Lock cost?
  - One atomic CAS from 0 to locked, with no queue, scheduler operation or system call. See [lock fast path](#lock-fast-path).
- Is Mutex a spinlock?
  - No. It spins briefly when the runtime predicts the owner will release soon, then parks the goroutine on the mutex semaphore. See [contended lock path](#contended-lock-path).
- Why can a woken waiter lose to a new goroutine?
  - In normal mode a woken waiter does not own the mutex, it races with goroutines that are already running. This barging improves throughput. See [normal and starvation modes](#normal-and-starvation-modes).
- How does starvation mode fix that?
  - After a waiter fails to acquire the mutex for about 1 ms, the mutex enters starvation mode. Unlock then hands ownership directly to the front waiter, and new arrivals do not spin or steal but join the back of the queue.
- What happens on Unlock of an unlocked mutex?
  - It is a fatal runtime error. See [unlock path](#unlock-path).
- Can another goroutine unlock a mutex?
  - Yes, a mutex is not tied to a goroutine, so one goroutine may lock it and another unlock it. This is occasionally useful for handoff protocols, but ordinary code should keep ownership obvious. See [ownership and copying](#ownership-and-copying).

## Sources

- [Public `sync.Mutex` source](https://go.dev/src/sync/mutex.go)
- [Internal mutex implementation](https://go.dev/src/internal/sync/mutex.go)
- [Runtime semaphore implementation](https://go.dev/src/runtime/sema.go)
- [Package documentation](https://pkg.go.dev/sync#Mutex)
