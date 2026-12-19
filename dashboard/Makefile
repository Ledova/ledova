.PHONY: help install dev build preview test typecheck lint

include $(dir $(lastword $(MAKEFILE_LIST)))../frontend.mk

help:
	@echo "Ledova dashboard (local development only)"
	@echo "  make install    Install the root workspace"
	@echo "  make dev        Start Vite locally"
	@echo "  make build      Build the dashboard"
	@echo "  make test       Run dashboard tests"
	@echo "  make typecheck  Check TypeScript"
	@echo "  make lint       Check source lint"

install:
	cd .. && npm ci

test:
	npm test

.DEFAULT_GOAL := help
