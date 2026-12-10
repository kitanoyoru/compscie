PYTHON ?= python3
ORGANIZE := $(PYTHON) tools/organize.py
NOTES := $(PYTHON) tools/notes.py

.DEFAULT_GOAL := help
.PHONY: help hooks brief tutor-check topic note readme organize apply platform platform-test platform-e2e platform-build platform-hosted lint lint-fix pretty

help: ## Show this help
	@awk 'BEGIN {FS = ":.*?## "} \
		/^##@/ {printf "\n\033[1m%s\033[0m\n", substr($$0, 5)} \
		/^[a-zA-Z0-9_-]+:.*?## / {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}' \
		$(MAKEFILE_LIST)

##@ Setup

hooks: ## Install git hooks: every commit dates new notes and rebuilds READMEs
	@git config core.hooksPath .githooks
	@echo "hooks installed from .githooks/"

##@ Tutor

brief: ## Show today's tutor brief: proposal, warm-up cards and steps
	@./tutor brief

tutor-check: ## Validate courses, lesson notes, card answers and generated pages
	@./tutor check

##@ Notes

topic: ## New topic from notes/_template (NAME=clickhouse)
	@$(NOTES) new-topic "$(NAME)"

note: ## New note in a topic (TOPIC=clickhouse NOTE=data-part)
	@$(NOTES) new-note "$(TOPIC)" "$(NOTE)"

readme: ## Date new notes and regenerate READMEs (the pre-commit hook runs this)
	@$(NOTES) sync

##@ LeetCode

organize: ## Preview how loose problem folders would be filed (dry run)
	@$(ORGANIZE)

apply: ## File problem folders by difficulty and refresh READMEs
	@$(ORGANIZE) --apply

##@ Platform

platform: ## Start the local learning platform (all pages, with the tutor's record)
	@yarn --cwd web run dev

platform-test: ## Run the React learning platform test suite
	@yarn --cwd web run test --run
	@yarn --cwd web run test:scripts

platform-e2e: ## Run the browser tests of both builds (first time: yarn --cwd web playwright install chromium)
	@yarn --cwd web run e2e

platform-build: ## Type-check and build the React learning platform
	@yarn --cwd web run build

platform-hosted: ## Build the LeetCode-only site that GitHub Pages serves
	@yarn --cwd web run build:hosted

##@ Quality

lint: ## Run the same format-checks as CI (gofmt/rustfmt/ruff/google-java-format/prettier/sqlfluff)
	@bash tools/lint.sh

lint-fix: ## Same checks, but let each formatter rewrite badly formatted files
	@bash tools/lint.sh --fix

pretty: ## Format the whole repo with prettier
	@yarn pretty
