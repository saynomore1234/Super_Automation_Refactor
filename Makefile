# Playwright E2E Tests Makefile
# Usage: make <target>

.PHONY: help install test test-prod test-staging test-compare-dry-run test-identical setup-github list-last-failed-html-checks find-workflows test-workflow test-compare-interactive test-content test-functional clean report

# Default target
help:
	@echo "Available targets:"
	@echo "  install      - Install dependencies and Playwright browsers"
	@echo "  test-content - Interactive test comparison (RECOMMENDED - choose which website to test)"
	@echo "  test-functional - Run functional tests for master-testing.super.site (search + password + form)"
	@echo "  list-last-failed-html-checks - List last failed HTML checks from GitHub Actions"
	@echo "  clean        - Clean test artifacts and node_modules"

# Install dependencies and browsers
install:
	@echo "Installing dependencies..."
	npm install
	@echo "Installing Playwright browsers..."
	npx playwright install

# Clean test artifacts and dependencies
clean:
	@echo "Cleaning test artifacts..."
	rm -rf test-results/
	rm -rf playwright-report/
	rm -rf playwright/.cache/
	@echo "Cleaning node_modules..."
	rm -rf node_modules/
	@echo "Cleaning package-lock.json..."
	rm -f package-lock.json
	@echo "Clean complete!"


# List last failed HTML checks from GitHub Actions
list-last-failed-html-checks:
	@echo "📋 Listing last failed HTML checks from GitHub Actions..."
	@echo "This shows which websites failed the HTML size check without running tests."
	node scripts/list-failed-checks.js


# Interactive test comparison - choose which website to test
test-content:
	@echo "🧪 Starting Interactive Test Comparison..."
	@echo "This will show you available websites and let you choose which one to test."
	node scripts/test-compare-interactive.js

# Functional tests (if you have functional test files)
test-functional:
	@echo "🔧 Running functional tests..."
	@echo "Add your functional test files to this command."
	@echo "Example: TEST_ENV=production npx playwright test tests/functional/*.spec.js"
