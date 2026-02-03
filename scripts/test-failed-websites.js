#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

class FailedWebsitesTester {
  constructor() {
    this.outputDir = path.join(__dirname, '..', 'test-results');
    this.artifactsDir = path.join(__dirname, '..', 'artifacts');
    this.configDir = path.join(__dirname, '..', 'config');
    this.ensureDirectories();
    this.loadConfig();
    this.failedWebsites = [];
    this.testResults = [];
  }


  ensureDirectories() {
    [this.outputDir, this.artifactsDir, this.configDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });
  }

  loadConfig() {
    const configPath = path.join(this.configDir, 'github.json');
    try {
      this.config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch (error) {
      console.log('⚠️  Could not load GitHub config, using defaults');
      this.config = {
        owner: 'your-github-org',
        repo: 'your-repo-name',
        workflowName: 'html-size-check'
      };
    }
  }

  async downloadHTMLSizeCheckResults() {
    console.log('📥 Getting latest HTML size check results from GitHub Actions...');
    
    try {
      // Get the latest workflow run ID
      const workflowRun = await this.getLatestWorkflowRun();
      if (!workflowRun) {
        console.log('❌ No recent workflow runs found');
        return [];
      }
      
      console.log(`📋 Found workflow run: ${workflowRun.id} (${workflowRun.status})`);
      
      // Download artifacts from the workflow run
      const artifacts = await this.downloadWorkflowArtifacts(workflowRun.id);
      
      // Parse the results from the artifacts
      const failedWebsites = await this.parseArtifactsForFailures(artifacts);
      
      return { failedWebsites, artifacts };
      
    } catch (error) {
      console.error('❌ Error getting HTML size check results:', error.message);
      return { failedWebsites: [], artifacts: [] };
    }
  }

  parseHTMLSizeCheckOutput(output) {
    const lines = output.split('\n');
    const failedWebsites = new Set(); // Use Set to avoid duplicates
    
    for (const line of lines) {
      // Look for FAIL entries - multiple possible formats
      if (line.includes('FAIL|') || line.includes(' -> FAIL')) {
        // Format 1: FAIL|domain.com/path -> ...
        let match = line.match(/^FAIL\|([^|]+)\s*->/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.add(domainPath);
          continue;
        }
        
        // Format 2: domain.com/path -> ... -> FAIL
        match = line.match(/^([^|]+)\s*->\s*[^->]+\s*->\s*FAIL/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.add(domainPath);
          continue;
        }
        
        // Format 3: domain.com/path -> FAILED
        match = line.match(/^([^|]+)\s*->\s*FAILED/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.add(domainPath);
          continue;
        }
        
        // Format 4: timestamp domain.com/path -> ... -> FAIL (GitHub Actions format)
        match = line.match(/^\d{4}-\d{2}-\d{2}T[\d:.-]+Z\s+([^\s]+)\s*->\s*[^->]+\s*->\s*FAIL/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.add(domainPath);
          continue;
        }
        
        // Format 5: Just look for lines ending with -> FAIL
        match = line.match(/([^\s]+)\s*->\s*[^->]+\s*->\s*FAIL$/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.add(domainPath);
          continue;
        }
      }
      
      // Look for ERROR entries
      if (line.includes('ERROR|') || line.includes(' -> ERROR')) {
        let match = line.match(/^ERROR\|([^|]+)\s*->/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.add(domainPath);
          continue;
        }
        
        match = line.match(/^([^|]+)\s*->\s*[^->]+\s*->\s*ERROR/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.add(domainPath);
          continue;
        }
      }
    }
    
    // Clean up timestamps from domain names
    const cleanDomain = (domain) => {
      // Remove timestamp prefix if present
      return domain.replace(/^\d{4}-\d{2}-\d{2}T[\d:.-]+Z\s+/, '');
    };
    
    const uniqueFailedWebsites = Array.from(failedWebsites).map(cleanDomain);
    console.log(`🔍 Found ${uniqueFailedWebsites.length} failed websites`);
    return uniqueFailedWebsites;
  }

  async getLatestWorkflowRun() {
    const githubToken = process.env.GITHUB_TOKEN;
    if (!githubToken) {
      throw new Error('GITHUB_TOKEN environment variable is required');
    }

    const { owner, repo, workflowId } = this.config;

    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflowId}/runs?per_page=1`, {
      headers: {
        'Authorization': `token ${githubToken}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.workflow_runs[0] || null;
  }

  async downloadWorkflowArtifacts(runId) {
    const githubToken = process.env.GITHUB_TOKEN;
    const { owner, repo } = this.config;

    // Get artifacts list
    const artifactsResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/runs/${runId}/artifacts`, {
      headers: {
        'Authorization': `token ${githubToken}`,
        'Accept': 'application/vnd.github.v3+json'
      }
    });

    if (!artifactsResponse.ok) {
      throw new Error(`GitHub API error: ${artifactsResponse.status} ${artifactsResponse.statusText}`);
    }

    const artifactsData = await artifactsResponse.json();
    const artifacts = [];

    // Download each artifact
    for (const artifact of artifactsData.artifacts) {
      console.log(`📥 Downloading artifact: ${artifact.name}`);
      
      const downloadResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/artifacts/${artifact.id}/zip`, {
        headers: {
          'Authorization': `token ${githubToken}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!downloadResponse.ok) {
        console.error(`❌ Failed to download artifact ${artifact.name}`);
        continue;
      }

      const artifactPath = path.join(this.artifactsDir, `${artifact.name}.zip`);
      const buffer = await downloadResponse.arrayBuffer();
      fs.writeFileSync(artifactPath, Buffer.from(buffer));

      // Extract the zip file
      const extractPath = path.join(this.artifactsDir, artifact.name);
      await this.extractZip(artifactPath, extractPath);
      
      artifacts.push({
        name: artifact.name,
        path: extractPath,
        zipPath: artifactPath
      });
    }

    return artifacts;
  }

  async extractZip(zipPath, extractPath) {
    const AdmZip = require('adm-zip');
    const zip = new AdmZip(zipPath);
    zip.extractAllTo(extractPath, true);
  }

  async parseArtifactsForFailures(artifacts) {
    const failedWebsites = new Set();

    for (const artifact of artifacts) {
      // Look for log files or result files in the artifact
      const files = this.getAllFiles(artifact.path);
      
      for (const file of files) {
        if (file.endsWith('.log') || file.endsWith('.txt') || file.endsWith('.json')) {
          try {
            const content = fs.readFileSync(file, 'utf8');
            const websiteFailures = this.parseHTMLSizeCheckOutput(content);
            websiteFailures.forEach(website => failedWebsites.add(website));
          } catch (error) {
            console.log(`⚠️  Could not parse file: ${file}`);
          }
        }
      }
    }

    return Array.from(failedWebsites);
  }

  getAllFiles(dirPath) {
    const files = [];
    
    function traverse(currentPath) {
      const items = fs.readdirSync(currentPath);
      
      for (const item of items) {
        const fullPath = path.join(currentPath, item);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
          traverse(fullPath);
        } else {
          files.push(fullPath);
        }
      }
    }
    
    traverse(dirPath);
    return files;
  }

  async downloadHTMLArtifact(url, filename) {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https:') ? https : http;
      
      protocol.get(url, (response) => {
        if (response.statusCode !== 200) {
          reject(new Error(`HTTP ${response.statusCode}: ${response.statusMessage}`));
          return;
        }
        
        const filePath = path.join(this.artifactsDir, filename);
        const fileStream = fs.createWriteStream(filePath);
        
        response.pipe(fileStream);
        
        fileStream.on('finish', () => {
          fileStream.close();
          resolve(filePath);
        });
        
        fileStream.on('error', (err) => {
          fs.unlink(filePath, () => {}); // Delete the file on error
          reject(err);
        });
      }).on('error', reject);
    });
  }

  async downloadWebsiteArtifacts(domainPath, artifacts) {
    console.log(`📥 Looking for artifacts for ${domainPath}...`);
    
    const domain = domainPath.split('/')[0];
    const pathPart = domainPath.includes('/') ? domainPath.substring(domainPath.indexOf('/')) : '/';
    
    const safeDomain = domain.replace(/[^a-zA-Z0-9.-]/g, '_');
    const safePath = pathPart.replace(/[^a-zA-Z0-9.-]/g, '_');
    
    // Look for HTML files in the downloaded artifacts
    let prodFile = null;
    let stagingFile = null;
    
    for (const artifact of artifacts) {
      const files = this.getAllFiles(artifact.path);
      
      for (const file of files) {
        const filename = path.basename(file);
        
        // Look for production HTML files
        if (filename.includes(safeDomain) && filename.includes('production') && filename.endsWith('.html')) {
          prodFile = file;
        }
        
        // Look for staging HTML files
        if (filename.includes(safeDomain) && filename.includes('staging') && filename.endsWith('.html')) {
          stagingFile = file;
        }
      }
    }
    
    if (!prodFile || !stagingFile) {
      console.log(`⚠️  Could not find HTML artifacts for ${domainPath} in GitHub artifacts`);
      console.log(`   Looking for files containing: ${safeDomain}`);
      return null;
    }
    
    console.log(`✅ Found artifacts for ${domainPath}`);
    return {
      domain: domain,
      path: pathPart,
      prodFile: prodFile,
      stagingFile: stagingFile
    };
  }

  async runTestAgainstArtifacts(websiteInfo) {
    console.log(`🧪 Running test for ${websiteInfo.domain}${websiteInfo.path}...`);
    
    // Check if we have a test file for this website
    const testFile = this.findTestFile(websiteInfo.domain);
    
    if (!testFile) {
      console.log(`⚠️  No test file found for ${websiteInfo.domain} - skipping`);
      return {
        domain: websiteInfo.domain,
        path: websiteInfo.path,
        success: false,
        error: 'No test file available',
        hasTest: false
      };
    }
    
    try {
      // Create a temporary test file that uses the downloaded artifacts
      const tempTestFile = await this.createTempTestFile(websiteInfo, testFile);
      
      // Run the test against the artifacts
      const result = await this.runPlaywrightTest(tempTestFile, websiteInfo);
      
      // Clean up temp file
      fs.unlinkSync(tempTestFile);
      
      return {
        domain: websiteInfo.domain,
        path: websiteInfo.path,
        success: result.success,
        metrics: result.metrics,
        hasTest: true,
        prodFile: websiteInfo.prodFile,
        stagingFile: websiteInfo.stagingFile
      };
      
    } catch (error) {
      console.error(`❌ Test failed for ${websiteInfo.domain}:`, error.message);
      return {
        domain: websiteInfo.domain,
        path: websiteInfo.path,
        success: false,
        error: error.message,
        hasTest: true
      };
    }
  }

  findTestFile(domain) {
    const testsDir = path.join(__dirname, '..', 'tests');
    const files = fs.readdirSync(testsDir);
    
    // Look for test files that match the domain
    for (const file of files) {
      if (file.includes(domain.replace('.', '-')) || file.includes(domain.replace('.', '_'))) {
        return path.join(testsDir, file);
      }
    }
    
    // Check for generic test files that might work
    const genericFiles = files.filter(f => f.includes('detailed.spec.js'));
    return genericFiles.length > 0 ? path.join(testsDir, genericFiles[0]) : null;
  }

  async createTempTestFile(websiteInfo, originalTestFile) {
    const tempTestFile = path.join(this.artifactsDir, `temp_${websiteInfo.domain.replace(/[^a-zA-Z0-9.-]/g, '_')}.spec.js`);
    
    // Read the original test file
    let testContent = fs.readFileSync(originalTestFile, 'utf8');
    
    // Replace the baseUrl logic to use local files
    const fileUrlRegex = /const baseUrl = isStaging[\s\S]*?;[\s\S]*?const baseUrl = isStaging[\s\S]*?;/;
    const newBaseUrlLogic = `
const isStaging = process.env.TEST_ENV === 'staging';
const baseUrl = isStaging 
  ? 'file://${websiteInfo.stagingFile}'
  : 'file://${websiteInfo.prodFile}';
`;
    
    testContent = testContent.replace(fileUrlRegex, newBaseUrlLogic);
    
    // Write the temporary test file
    fs.writeFileSync(tempTestFile, testContent);
    
    return tempTestFile;
  }

  async runPlaywrightTest(testFile, websiteInfo) {
    try {
      const output = execSync(`TEST_ENV=production npx playwright test "${testFile}"`, {
        encoding: 'utf8',
        stdio: 'pipe',
        cwd: path.join(__dirname, '..')
      });
      
      // Parse the test output to extract metrics
      const metrics = this.parseTestOutput(output);
      
      return {
        success: true,
        metrics: metrics,
        output: output
      };
      
    } catch (error) {
      // Try staging environment
      try {
        const output = execSync(`TEST_ENV=staging npx playwright test "${testFile}"`, {
          encoding: 'utf8',
          stdio: 'pipe',
          cwd: path.join(__dirname, '..')
        });
        
        const metrics = this.parseTestOutput(output);
        
        return {
          success: true,
          metrics: metrics,
          output: output
        };
        
      } catch (stagingError) {
        throw new Error(`Both production and staging tests failed: ${error.message}`);
      }
    }
  }

  parseTestOutput(output) {
    const metrics = {};
    const lines = output.split('\n');
    
    // Look for the JSON summary
    for (const line of lines) {
      if (line.includes('📋 Test Summary:')) {
        const nextLine = lines[lines.indexOf(line) + 1];
        if (nextLine) {
          try {
            const jsonStart = output.indexOf('{', output.indexOf('📋 Test Summary:'));
            const jsonEnd = output.lastIndexOf('}') + 1;
            if (jsonStart !== -1 && jsonEnd !== -1) {
              const jsonStr = output.substring(jsonStart, jsonEnd);
              const summary = JSON.parse(jsonStr);
              return summary.contentMetrics || {};
            }
          } catch (e) {
            console.log('Could not parse JSON summary');
          }
        }
      }
    }
    
    return metrics;
  }

  generateReport() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportPath = path.join(this.outputDir, `failed-websites-test-${timestamp}.json`);
    const htmlReportPath = path.join(this.outputDir, `failed-websites-test-${timestamp}.html`);
    
    const report = {
      timestamp: new Date().toISOString(),
      totalFailedWebsites: this.failedWebsites.length,
      testedWebsites: this.testResults.filter(r => r.hasTest).length,
      untestedWebsites: this.testResults.filter(r => !r.hasTest).length,
      successfulTests: this.testResults.filter(r => r.success).length,
      failedTests: this.testResults.filter(r => !r.success && r.hasTest).length,
      results: this.testResults
    };
    
    // Save JSON report
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    // Generate HTML report
    const htmlReport = this.generateHTMLReport(report);
    fs.writeFileSync(htmlReportPath, htmlReport);
    
    console.log(`\n📊 Reports generated:`);
    console.log(`   JSON: file://${reportPath}`);
    console.log(`   HTML: file://${htmlReportPath} (shift+click to open in browser)`);
    
    return { jsonPath: reportPath, htmlPath: htmlReportPath };
  }

  generateHTMLReport(report) {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Failed Websites Test Report</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { background: #2c3e50; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .header h1 { margin: 0; font-size: 24px; }
        .header p { margin: 5px 0 0 0; opacity: 0.8; }
        .content { padding: 20px; }
        .summary { background: #e3f2fd; border: 1px solid #2196f3; border-radius: 6px; padding: 15px; margin-bottom: 20px; }
        .summary h3 { margin: 0 0 10px 0; color: #1976d2; }
        .card { background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 6px; padding: 15px; margin-bottom: 15px; }
        .card h3 { margin: 0 0 10px 0; color: #495057; }
        .status { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
        .status.success { background: #d4edda; color: #155724; }
        .status.failure { background: #f8d7da; color: #721c24; }
        .status.warning { background: #fff3cd; color: #856404; }
        .metric { display: flex; justify-content: space-between; margin: 8px 0; padding: 5px 0; border-bottom: 1px solid #e9ecef; }
        .metric:last-child { border-bottom: none; }
        .metric-label { font-weight: 500; }
        .metric-value { font-family: monospace; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🧪 Failed Websites Test Report</h1>
            <p>Generated on ${new Date(report.timestamp).toLocaleString()}</p>
        </div>
        
        <div class="content">
            <div class="summary">
                <h3>📋 Executive Summary</h3>
                <p><strong>Total Failed Websites:</strong> ${report.totalFailedWebsites}</p>
                <p><strong>Websites with Tests:</strong> ${report.testedWebsites}</p>
                <p><strong>Websites without Tests:</strong> ${report.untestedWebsites}</p>
                <p><strong>Successful Tests:</strong> ${report.successfulTests}</p>
                <p><strong>Failed Tests:</strong> ${report.failedTests}</p>
            </div>
            
            <div class="card">
                <h3>🌐 Test Results</h3>
                ${report.results.map(result => `
                    <div style="margin: 10px 0; padding: 10px; border: 1px solid #dee2e6; border-radius: 4px;">
                        <h4 style="margin: 0 0 5px 0;">${result.domain}${result.path}</h4>
                        <p style="margin: 5px 0;">
                            <span class="status ${result.hasTest ? (result.success ? 'success' : 'failure') : 'warning'}">
                                ${result.hasTest ? (result.success ? 'TESTED - PASSED' : 'TESTED - FAILED') : 'NO TEST AVAILABLE'}
                            </span>
                        </p>
                        ${result.hasTest && result.metrics ? `
                            <div style="margin-top: 10px;">
                                <strong>Metrics:</strong>
                                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-top: 5px;">
                                    ${Object.entries(result.metrics).map(([key, value]) => `
                                        <div class="metric">
                                            <span class="metric-label">${key}:</span>
                                            <span class="metric-value">${value}</span>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        ` : ''}
                        ${result.error ? `<p style="color: #dc3545; margin: 5px 0; font-size: 12px;">Error: ${result.error}</p>` : ''}
                    </div>
                `).join('')}
            </div>
        </div>
    </div>
</body>
</html>
    `;
  }

  async run() {
    console.log('🧪 Starting Failed Websites Test...');
    console.log('=' .repeat(50));
    
    try {
      // Step 1: Download HTML size check results and artifacts from GitHub
      const { failedWebsites, artifacts } = await this.downloadHTMLSizeCheckResults();
      this.failedWebsites = failedWebsites;
      
      if (this.failedWebsites.length === 0) {
        console.log('✅ No failed websites found - all HTML size checks passed!');
        return { success: true, message: 'No failed websites to test' };
      }
      
      console.log(`\n🔍 Found ${this.failedWebsites.length} failed websites:`);
      this.failedWebsites.forEach(website => console.log(`   • ${website}`));
      
      // Step 2: Find artifacts for each failed website
      console.log('\n📥 Looking for HTML artifacts in downloaded files...');
      const websiteInfos = [];
      
      for (const website of this.failedWebsites) {
        const info = await this.downloadWebsiteArtifacts(website, artifacts);
        if (info) {
          websiteInfos.push(info);
        }
      }
      
      console.log(`\n✅ Downloaded artifacts for ${websiteInfos.length} websites`);
      
      // Step 3: Run tests against artifacts
      console.log('\n🧪 Running tests against downloaded artifacts...');
      
      for (const websiteInfo of websiteInfos) {
        const result = await this.runTestAgainstArtifacts(websiteInfo);
        this.testResults.push(result);
      }
      
      // Step 4: Generate reports
      const reports = this.generateReport();
      
      // Step 5: Print summary
      this.printSummary();
      
      console.log('\n✅ Failed websites test completed!');
      
      return {
        success: true,
        reports,
        results: this.testResults
      };
      
    } catch (error) {
      console.error('\n❌ Failed websites test failed:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  printSummary() {
    console.log('\n' + '='.repeat(50));
    console.log('📊 FAILED WEBSITES TEST SUMMARY');
    console.log('='.repeat(50));
    
    console.log(`\n📋 Overview:`);
    console.log(`   Total failed websites: ${this.failedWebsites.length}`);
    console.log(`   Websites with tests: ${this.testResults.filter(r => r.hasTest).length}`);
    console.log(`   Websites without tests: ${this.testResults.filter(r => !r.hasTest).length}`);
    console.log(`   Successful tests: ${this.testResults.filter(r => r.success).length}`);
    console.log(`   Failed tests: ${this.testResults.filter(r => !r.success && r.hasTest).length}`);
    
    console.log(`\n🌐 Website Results:`);
    this.testResults.forEach(result => {
      const status = result.hasTest ? (result.success ? '✅' : '❌') : '⚠️';
      console.log(`   ${status} ${result.domain}${result.path} ${result.hasTest ? (result.success ? '(PASSED)' : '(FAILED)') : '(NO TEST)'}`);
    });
    
    console.log('\n' + '='.repeat(50));
  }
}

// Run the test if this script is executed directly
if (require.main === module) {
  const tester = new FailedWebsitesTester();
  tester.run().then(result => {
    process.exit(result.success ? 0 : 1);
  });
}

module.exports = FailedWebsitesTester;
