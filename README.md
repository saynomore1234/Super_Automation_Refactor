# Website Automation Testing Suite

A comprehensive Playwright-based testing framework for comparing production and staging environments of websites. This automation suite provides detailed content validation, accessibility checks, and environment comparison capabilities.

## 🎯 Features

- **Comprehensive Content Testing**: Validates headings, paragraphs, images, links, lists, tables, videos, forms, and more
- **Environment Comparison**: Compare production and staging environments side-by-side
- **Accessibility Checks**: Validates ARIA attributes, alt text, and accessibility best practices
- **Cookie/GTM Bypass**: Intelligently filters out dynamic elements (cookie consent, GTM) for consistent comparisons
- **Interactive Testing**: Choose which websites to test interactively
- **GitHub Integration**: Download and test against artifacts from GitHub Actions workflows
- **Detailed Reporting**: Generates JSON and HTML reports with comprehensive test results
- **CI/CD Ready**: Designed to work seamlessly in continuous integration pipelines

## 📋 Table of Contents

- [Quick Start](#quick-start)
- [Installation](#installation)
- [Usage](#usage)
- [Adding New Websites](#adding-new-websites)
- [Configuration](#configuration)
- [Test Structure](#test-structure)
- [Environment Variables](#environment-variables)
- [Troubleshooting](#troubleshooting)

## 🚀 Quick Start

### 1. Install Dependencies

```bash
make install
```

This will install all npm dependencies and Playwright browsers.

### 2. Run Tests

**Interactive Content Tests (Recommended)**
```bash
make test-content
```

This will show you available test files and let you choose which website to test.

**Run All Tests**
```bash
npm test
```

**Test Specific Environment**
```bash
# Production only
TEST_ENV=production npm test

# Staging only
TEST_ENV=staging npm test
```

## 📦 Installation

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Step-by-Step Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd website-automation-tests
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Install Playwright browsers**
   ```bash
   npx playwright install
   ```

4. **Configure GitHub integration (optional)**
   ```bash
   make setup-github
   ```
   Or manually edit `config/github.json` with your repository details.

## 💻 Usage

### Interactive Test Comparison

The recommended way to run tests is using the interactive mode:

```bash
make test-content
```

This will:
1. Show you all available test files
2. Let you choose which website(s) to test
3. Run tests for both production and staging
4. Generate comparison reports

### List Failed Checks from GitHub

If you have GitHub Actions integration set up:

```bash
make list-last-failed-html-checks
```

This will list websites that failed HTML size checks in your latest GitHub Actions workflow run.

### Test Failed Websites

Test websites that failed in GitHub Actions:

```bash
make test-workflow
```

### Clean Test Artifacts

```bash
make clean
```

## ➕ Adding New Websites

### Step 1: Create Test File

Create a new test file in `tests/content/` directory. You can use the example file as a template:

```bash
cp tests/content/example-website-detailed.spec.js tests/content/your-website-detailed.spec.js
```

### Step 2: Customize the Test File

Edit the test file and update:

1. **Base URLs**: Replace `example-website.com` with your actual website URL
   ```javascript
   const baseUrl = isStaging 
     ? 'https://staging-dev.example.com/?domain=your-website.com'
     : 'https://your-website.com';
   ```

2. **Keywords**: Update the keywords array with terms relevant to your website
   ```javascript
   const keywords = ['your', 'website', 'keywords'];
   ```

3. **Test Name**: Update the test description
   ```javascript
   test(`your-website.com detailed content validation (${isStaging ? 'staging' : 'production'})`, async ({ page }) => {
   ```

### Step 3: Test Your New File

```bash
npx playwright test tests/content/your-website-detailed.spec.js
```

### Step 4: Verify Integration

```bash
make test-content
```

Your new website should now appear in the interactive test list.

## ⚙️ Configuration

### GitHub Configuration

Edit `config/github.json` to configure GitHub Actions integration:

```json
{
  "owner": "your-github-org",
  "repo": "your-repo-name",
  "workflowId": "your-workflow-id",
  "description": "GitHub repository configuration for downloading HTML size check artifacts"
}
```

Or use the setup script:

```bash
make setup-github
```

### Playwright Configuration

Edit `playwright.config.js` to customize:
- Test directories
- Timeouts
- Browsers
- Reporters
- Screenshot/video settings

## 📁 Test Structure

```
tests/
├── content/              # Content validation tests
│   ├── example-website-detailed.spec.js
│   └── [your-website]-detailed.spec.js
└── functional/          # Functional tests (if applicable)
    └── [functional-tests].spec.js
```

### Test File Structure

Each test file includes:

1. **Environment Setup**: Production vs Staging URL configuration
2. **Page Navigation**: Navigate to the website
3. **Cookie Consent Handling**: Automatically handle cookie banners
4. **Content Validation**: 
   - Headings (h1-h6)
   - Paragraphs
   - Images (with alt text validation)
   - Links
   - Lists
   - Tables
   - Videos
   - Forms
   - Icons
5. **Accessibility Checks**: ARIA attributes, alt text
6. **Keyword Validation**: Website-specific keywords
7. **Contact Information**: Email, phone, contact forms
8. **Call-to-Action Elements**: Buttons and links
9. **Test Summary**: JSON output with all metrics

## 🔧 Environment Variables

- `TEST_ENV=production` - Test production environment
- `TEST_ENV=staging` - Test staging environment
- `GITHUB_TOKEN` - GitHub personal access token for GitHub Actions integration

Set GitHub token:
```bash
export GITHUB_TOKEN=your_github_token_here
```

For permanent use (Linux/Mac):
```bash
echo 'export GITHUB_TOKEN=your_github_token_here' >> ~/.zshrc
# or ~/.bashrc
```

## 🐛 Troubleshooting

### Tests fail with timeout errors

- Use `make test-content` and select individual websites instead of "ALL"
- Increase timeout values in `playwright.config.js`
- Check if the website is accessible and loading properly

### GitHub integration not working

1. Run `make setup-github` to configure repository details
2. Set `GITHUB_TOKEN` environment variable
3. Verify your token has the necessary permissions (repo, actions:read)

### Staging tests fail

- Some staging environments may not be ready yet - test production first
- Verify staging URLs are correct in your test files
- Check if staging environment requires authentication

### Cookie consent banners interfere with tests

The test suite automatically handles cookie consent banners. If issues persist:
- Check the cookie consent selectors in your test file
- Verify the banner structure matches expected patterns
- Add custom selectors if needed

### Images fail to load

- Some external images may fail due to CORS or authentication
- This is expected and won't fail the test
- Check the test report for broken image details

## 📊 Test Reports

Test reports are generated in the `test-results/` directory:

- **JSON Reports**: Machine-readable test results
- **HTML Reports**: Visual test reports (open in browser)
- **Playwright Reports**: Use `npm run test:report` to view

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Add your test files following the example structure
4. Test your changes
5. Submit a pull request

## 📝 License

This project is open source and available for use and modification.

## 🙏 Acknowledgments

- Built with [Playwright](https://playwright.dev/)
- Uses Node.js and npm for package management

## 📚 Additional Resources

- [Playwright Documentation](https://playwright.dev/docs/intro)
- [Playwright Best Practices](https://playwright.dev/docs/best-practices)
- [Accessibility Testing Guide](https://playwright.dev/docs/accessibility-testing)

---

**Note**: This is a template automation suite. Customize it for your specific testing needs by:
- Adding your website URLs
- Updating keywords and content expectations
- Configuring your staging environment URLs
- Setting up GitHub Actions integration if needed
