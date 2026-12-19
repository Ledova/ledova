.PHONY: help install dev build preview typecheck lint

include $(dir $(lastword $(MAKEFILE_LIST)))../frontend.mk

help:
	@echo "Ledova public site (local development only)"
	@echo "  make install    Install dependencies"
	@echo "  make dev        Start Vite locally"
	@echo "  make build      Build the site"
	@echo "  make typecheck  Check TypeScript"
	@echo "  make lint       Check source lint"

install:
	npm ci

.DEFAULT_GOAL := help
