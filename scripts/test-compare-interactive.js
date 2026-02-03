#!/usr/bin/env node

const readline = require('readline');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class InteractiveTestComparator {
  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    this.testsDir = path.join(__dirname, '..', 'tests', 'content');
  }


  async askQuestion(question) {
    return new Promise((resolve) => {
      this.rl.question(question, (answer) => {
        resolve(answer.trim());
      });
    });
  }

  getAvailableTests() {
    if (!fs.existsSync(this.testsDir)) {
      return [];
    }

    const files = fs.readdirSync(this.testsDir);
    const testFiles = files.filter(file => file.endsWith('.spec.js') && !file.includes('master-testing-super-site'));
    
    return testFiles.map(file => {
      const filePath = path.join(this.testsDir, file);
      const content = fs.readFileSync(filePath, 'utf8');
      
      // Extract website information from the test file
      const websiteMatch = content.match(/Testing:\s*([^\s]+)/);
      const urlMatch = content.match(/baseUrl\s*=\s*isStaging\s*\?\s*'([^']+)'\s*:\s*'([^']+)'/);
      
      let websiteName = file.replace('.spec.js', '').replace(/-/g, ' ');
      let productionUrl = '';
      let stagingUrl = '';
      
      if (websiteMatch) {
        websiteName = websiteMatch[1];
      }
      
      if (urlMatch) {
        stagingUrl = urlMatch[1];
        productionUrl = urlMatch[2];
      }
      
      return {
        file,
        websiteName,
        productionUrl,
        stagingUrl,
        description: this.getWebsiteDescription(websiteName)
      };
    });
  }

  getWebsiteDescription(websiteName) {
    // Add descriptions for known websites
    const descriptions = {
      // Add your website descriptions here
    };
    
    return descriptions[websiteName] || 'Website testing and validation';
  }

  async run() {
    console.log('🧪 Interactive Test Comparison');
    console.log('=' .repeat(50));
    console.log('');

    try {
      // Get available tests
      const availableTests = this.getAvailableTests();
      
      if (availableTests.length === 0) {
        console.log('❌ No test files found in tests/ directory');
        this.rl.close();
        return;
      }

      // Display available tests
      console.log('📋 Available websites to test:');
      console.log('');
      
      availableTests.forEach((test, index) => {
        console.log(`   ${index + 1}. ${test.productionUrl}`);
      });
      console.log(`   ${availableTests.length + 1}. ALL - Test all websites`);
      console.log('');

      // Ask user to choose
      const choice = await this.askQuestion(`Enter the number of the website you want to test (1-${availableTests.length + 1}): `);
      
      const testIndex = parseInt(choice) - 1;
      
      if (isNaN(testIndex) || testIndex < 0 || testIndex > availableTests.length) {
        console.log('❌ Invalid choice. Please run the command again and select a valid number.');
        this.rl.close();
        return;
      }

      // Check if user selected "ALL"
      if (testIndex === availableTests.length) {
        console.log('');
        console.log('🎯 Selected: ALL websites');
        console.log(`📁 Test files: ${availableTests.length} websites`);
        console.log('');

        // Run comparison for all tests
        await this.runComparisonForAllTests(availableTests);
      } else {
        const selectedTest = availableTests[testIndex];
        
        console.log('');
        console.log(`🎯 Selected: ${selectedTest.websiteName}`);
        console.log(`📁 Test file: ${selectedTest.file}`);
        console.log('');

        // Run the comparison for the selected test
        await this.runComparisonForTest(selectedTest);
      }

    } catch (error) {
      console.error('❌ Error in interactive test comparison:', error.message);
    } finally {
      this.rl.close();
    }
  }

  async runComparisonForTest(test) {
    console.log('🚀 Running test comparison...');
    console.log('');

    try {
      // Run production test
      console.log('🏭 Testing PRODUCTION environment...');
      const prodOutput = execSync(`npx playwright test tests/content/${test.file}`, {
        encoding: 'utf8',
        stdio: 'pipe',
        cwd: path.join(__dirname, '..'),
        env: { ...process.env, TEST_ENV: 'production' },
        maxBuffer: 1024 * 1024 * 50 // 50MB buffer
      });
      
      console.log('✅ Production test completed');
      
      // Run staging test
      console.log('🧪 Testing STAGING environment...');
      const stagingOutput = execSync(`npx playwright test tests/content/${test.file}`, {
        encoding: 'utf8',
        stdio: 'pipe',
        cwd: path.join(__dirname, '..'),
        env: { ...process.env, TEST_ENV: 'staging' },
        maxBuffer: 1024 * 1024 * 50 // 50MB buffer
      });
      
      console.log('✅ Staging test completed');
      console.log('');

      // Parse results and generate comparison
      const prodResults = this.parseTestOutput(prodOutput, 'production');
      const stagingResults = this.parseTestOutput(stagingOutput, 'staging');
      
      // Generate comparison report
      const comparison = this.generateComparison(prodResults, stagingResults);
      
      // Display results
      this.displayResults(test, prodResults, stagingResults, comparison);
      
      // Generate reports
      this.generateReports(test, prodResults, stagingResults, comparison);

    } catch (error) {
      console.error('❌ Error running tests:', error.message);
    }
  }

  async runComparisonForAllTests(tests) {
    console.log('🚀 Running test comparison for ALL websites...');
    console.log('');

    const allResults = {
      production: { success: true, passed: 0, failed: 0, skipped: 0, total: 0, metrics: {} },
      staging: { success: true, passed: 0, failed: 0, skipped: 0, total: 0, metrics: {} },
      websites: []
    };

    try {
      // Test each website one by one
      for (let i = 0; i < tests.length; i++) {
        const test = tests[i];
        console.log(`\n📋 Testing website ${i + 1}/${tests.length}: ${test.websiteName}`);
        console.log('=' .repeat(60));

        try {
          // Run production test for this website
          console.log('🏭 Testing PRODUCTION environment...');
          const prodOutput = execSync(`npx playwright test tests/content/${test.file}`, {
            encoding: 'utf8',
            stdio: 'pipe',
            cwd: path.join(__dirname, '..'),
            env: { ...process.env, TEST_ENV: 'production' },
            maxBuffer: 1024 * 1024 * 50 // 50MB buffer
          });
          
          console.log('✅ Production test completed');
          
          // Run staging test for this website
          console.log('🧪 Testing STAGING environment...');
          const stagingOutput = execSync(`npx playwright test tests/content/${test.file}`, {
            encoding: 'utf8',
            stdio: 'pipe',
            cwd: path.join(__dirname, '..'),
            env: { ...process.env, TEST_ENV: 'staging' },
            maxBuffer: 1024 * 1024 * 50 // 50MB buffer
          });
          
          console.log('✅ Staging test completed');

          // Parse results for this website
          const prodResults = this.parseTestOutput(prodOutput, 'production');
          const stagingResults = this.parseTestOutput(stagingOutput, 'staging');
          
          // Generate comparison for this website
          const comparison = this.generateComparison(prodResults, stagingResults);
          
          // Store results
          allResults.websites.push({
            test,
            production: prodResults,
            staging: stagingResults,
            comparison
          });

          // Aggregate totals
          allResults.production.passed += prodResults.passed;
          allResults.production.failed += prodResults.failed;
          allResults.production.skipped += prodResults.skipped;
          allResults.production.total += prodResults.total;
          
          allResults.staging.passed += stagingResults.passed;
          allResults.staging.failed += stagingResults.failed;
          allResults.staging.skipped += stagingResults.skipped;
          allResults.staging.total += stagingResults.total;

          // Aggregate metrics
          Object.keys(prodResults.metrics).forEach(key => {
            if (!allResults.production.metrics[key]) {
              allResults.production.metrics[key] = 0;
            }
            allResults.production.metrics[key] += prodResults.metrics[key] || 0;
          });

          Object.keys(stagingResults.metrics).forEach(key => {
            if (!allResults.staging.metrics[key]) {
              allResults.staging.metrics[key] = 0;
            }
            allResults.staging.metrics[key] += stagingResults.metrics[key] || 0;
          });

          // Check if any test failed
          if (!prodResults.success) allResults.production.success = false;
          if (!stagingResults.success) allResults.staging.success = false;

          console.log(`✅ Website ${i + 1} completed: ${comparison.overall.identical ? 'IDENTICAL' : 'DIFFERENCES FOUND'}`);

        } catch (error) {
          console.error(`❌ Error testing ${test.websiteName}:`, error.message);
          allResults.production.success = false;
          allResults.staging.success = false;
        }
      }

      // Generate overall comparison
      const overallComparison = this.generateComparison(allResults.production, allResults.staging);
      
      // Display results for all tests
      this.displayAllResults(allResults.production, allResults.staging, overallComparison, allResults.websites);
      
      // Generate reports for all tests
      this.generateAllReports(allResults.production, allResults.staging, overallComparison, allResults.websites);

    } catch (error) {
      console.error('❌ Error running tests:', error.message);
    }
  }

  parseTestOutput(output, environment) {
    const lines = output.split('\n');
    let websiteName = '';
    let websiteUrl = '';
    let passed = 0;
    let failed = 0;
    let skipped = 0;
    let total = 0;
    const metrics = {};

    // Look for website information
    for (const line of lines) {
      if (line.includes('🌐 Testing:')) {
        const match = line.match(/🌐 Testing:\s*([^\s]+)/);
        if (match) {
          websiteName = match[1];
        }
      }
      
      if (line.includes('🔗 URL:')) {
        const match = line.match(/🔗 URL:\s*(.+)/);
        if (match) {
          websiteUrl = match[1].trim();
        }
      }
    }

    // Look for test results - Playwright format: "6 passed (14.6s)"
    for (const line of lines) {
      // Look for Playwright's final summary format
      const playwrightMatch = line.match(/(\d+)\s+passed\s+\([\d.]+s\)/);
      if (playwrightMatch) {
        passed = parseInt(playwrightMatch[1]);
        failed = 0;
        skipped = 0;
        total = passed;
        break;
      }
      
      // Look for traditional format with passed/failed/skipped
      if (line.includes('passed') && line.includes('failed')) {
        const match = line.match(/(\d+)\s+passed.*?(\d+)\s+failed.*?(\d+)\s+skipped/);
        if (match) {
          passed = parseInt(match[1]);
          failed = parseInt(match[2]);
          skipped = parseInt(match[3]);
          total = passed + failed + skipped;
        }
      }
    }

    // Look for metrics in JSON summary - extract contentMetrics and elementDetails using regex
    const fullText = lines.join('\n');
    
    // Find the contentMetrics section using regex with proper brace counting
    const contentMetricsMatch = fullText.match(/"contentMetrics":\s*\{/);
    if (contentMetricsMatch) {
      const startIndex = contentMetricsMatch.index + contentMetricsMatch[0].length - 1; // Position of opening brace
      let braceCount = 0;
      let endIndex = startIndex;
      let inString = false;
      let escapeNext = false;
      
      for (let i = startIndex; i < fullText.length; i++) {
        const char = fullText[i];
        
        if (escapeNext) {
          escapeNext = false;
          continue;
        }
        
        if (char === '\\') {
          escapeNext = true;
          continue;
        }
        
        if (char === '"' && !escapeNext) {
          inString = !inString;
          continue;
        }
        
        if (!inString) {
          if (char === '{') {
            braceCount++;
          } else if (char === '}') {
            braceCount--;
            if (braceCount === 0) {
              endIndex = i;
              break;
            }
          }
        }
      }
      
      if (braceCount === 0) {
        try {
          const contentMetricsJson = `{"contentMetrics":${fullText.substring(startIndex, endIndex + 1)}}`;
          console.log(`Found contentMetrics JSON: ${contentMetricsJson.substring(0, 200)}...`);
          const parsed = JSON.parse(contentMetricsJson);
          if (parsed.contentMetrics) {
            console.log(`Successfully parsed contentMetrics:`, parsed.contentMetrics);
            Object.assign(metrics, parsed.contentMetrics);
          }
        } catch (e) {
          console.log(`Failed to parse contentMetrics JSON: ${e.message}`);
        }
      } else {
        console.log(`Could not find matching closing brace for contentMetrics`);
      }
    } else {
      console.log(`No contentMetrics found in test output`);
    }

    // Also try to extract elementDetails for detailed comparison
    let elementDetails = {};
    const elementDetailsMatch = fullText.match(/"elementDetails":\s*\{/);
    if (elementDetailsMatch) {
      const startIndex = elementDetailsMatch.index + elementDetailsMatch[0].length - 1;
      let braceCount = 0;
      let endIndex = startIndex;
      let inString = false;
      let escapeNext = false;
      
      for (let i = startIndex; i < fullText.length; i++) {
        const char = fullText[i];
        
        if (escapeNext) {
          escapeNext = false;
          continue;
        }
        
        if (char === '\\') {
          escapeNext = true;
          continue;
        }
        
        if (char === '"' && !escapeNext) {
          inString = !inString;
          continue;
        }
        
        if (!inString) {
          if (char === '{') {
            braceCount++;
          } else if (char === '}') {
            braceCount--;
            if (braceCount === 0) {
              endIndex = i;
              break;
            }
          }
        }
      }
      
      if (braceCount === 0) {
        try {
          const elementDetailsJson = `{"elementDetails":${fullText.substring(startIndex, endIndex + 1)}}`;
          const parsed = JSON.parse(elementDetailsJson);
          if (parsed.elementDetails) {
            console.log(`Successfully parsed elementDetails`);
            elementDetails = parsed.elementDetails;
          }
        } catch (e) {
          console.log(`Failed to parse elementDetails JSON: ${e.message}`);
        }
      }
    }

    return {
      environment,
      websiteName,
      websiteUrl,
      success: failed === 0,
      total,
      passed,
      failed,
      skipped,
      metrics,
      elementDetails
    };
  }

  generateComparison(prodResults, stagingResults) {
    const comparison = {
      overall: {
        identical: true,
        differencesFound: []
      },
      metrics: {},
      elementAnalysis: {}
    };

    // Compare metrics
    Object.keys(prodResults.metrics).forEach(key => {
      const prodValue = prodResults.metrics[key];
      const stagingValue = stagingResults.metrics[key];
      
      if (prodValue !== stagingValue) {
        comparison.overall.identical = false;
        comparison.metrics[key] = {
          production: prodValue,
          staging: stagingValue,
          difference: stagingValue - prodValue
        };
        comparison.overall.differencesFound.push(`${key}: ${stagingValue - prodValue > 0 ? '+' : ''}${stagingValue - prodValue}`);
      }
    });

    // Analyze detailed element differences
    if (prodResults.elementDetails && stagingResults.elementDetails) {
      // Compare paragraphs
      if (prodResults.elementDetails.paragraphs && stagingResults.elementDetails.paragraphs) {
        const prodParagraphs = prodResults.elementDetails.paragraphs;
        const stagingParagraphs = stagingResults.elementDetails.paragraphs;
        
        if (prodParagraphs.length !== stagingParagraphs.length) {
          comparison.elementAnalysis.paragraphs = {
            production: prodParagraphs,
            staging: stagingParagraphs,
            missingInStaging: prodParagraphs.filter(p => 
              !stagingParagraphs.some(sp => sp.text === p.text)
            ),
            extraInStaging: stagingParagraphs.filter(sp => 
              !prodParagraphs.some(p => p.text === sp.text)
            )
          };
        }
      }

      // Compare links
      if (prodResults.elementDetails.links && stagingResults.elementDetails.links) {
        const prodLinks = prodResults.elementDetails.links;
        const stagingLinks = stagingResults.elementDetails.links;
        
        if (prodLinks.length !== stagingLinks.length) {
          comparison.elementAnalysis.links = {
            production: prodLinks,
            staging: stagingLinks,
            missingInStaging: prodLinks.filter(l => 
              !stagingLinks.some(sl => sl.href === l.href && sl.text === l.text)
            ),
            extraInStaging: stagingLinks.filter(sl => 
              !prodLinks.some(l => l.href === sl.href && l.text === sl.text)
            )
          };
        }
      }
    }

    return comparison;
  }

  displayResults(test, prodResults, stagingResults, comparison) {
    console.log('📊 COMPARISON RESULTS');
    console.log('=' .repeat(50));
    console.log(`🌐 Website: ${test.websiteName}`);
    console.log('');
    
    console.log(`🏭 PRODUCTION: ${prodResults.success ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Tests: ${prodResults.passed} passed, ${prodResults.failed} failed, ${prodResults.skipped} skipped`);
    
    console.log(`\n🧪 STAGING: ${stagingResults.success ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Tests: ${stagingResults.passed} passed, ${stagingResults.failed} failed, ${stagingResults.skipped} skipped`);
    
    console.log(`\n🔍 IDENTITY CHECK: ${comparison.overall.identical ? '✅ IDENTICAL' : '❌ NOT IDENTICAL'}`);
    
    if (!comparison.overall.identical) {
      console.log('\n🚨 DIFFERENCES FOUND:');
      comparison.overall.differencesFound.forEach(diff => {
        console.log(`   • ${diff}`);
      });

      // Show detailed element analysis
      if (comparison.elementAnalysis.paragraphs) {
        console.log('\n📝 PARAGRAPH ANALYSIS:');
        if (comparison.elementAnalysis.paragraphs.missingInStaging.length > 0) {
          console.log(`   Missing in staging (${comparison.elementAnalysis.paragraphs.missingInStaging.length}):`);
          comparison.elementAnalysis.paragraphs.missingInStaging.forEach((p, i) => {
            console.log(`     ${i + 1}. "${p.preview}"`);
          });
        }
        if (comparison.elementAnalysis.paragraphs.extraInStaging.length > 0) {
          console.log(`   Extra in staging (${comparison.elementAnalysis.paragraphs.extraInStaging.length}):`);
          comparison.elementAnalysis.paragraphs.extraInStaging.forEach((p, i) => {
            console.log(`     ${i + 1}. "${p.preview}"`);
          });
        }
      }

      if (comparison.elementAnalysis.links) {
        console.log('\n🔗 LINK ANALYSIS:');
        if (comparison.elementAnalysis.links.missingInStaging.length > 0) {
          console.log(`   Missing in staging (${comparison.elementAnalysis.links.missingInStaging.length}):`);
          comparison.elementAnalysis.links.missingInStaging.forEach((l, i) => {
            console.log(`     ${i + 1}. ${l.preview}`);
          });
        }
        if (comparison.elementAnalysis.links.extraInStaging.length > 0) {
          console.log(`   Extra in staging (${comparison.elementAnalysis.links.extraInStaging.length}):`);
          comparison.elementAnalysis.links.extraInStaging.forEach((l, i) => {
            console.log(`     ${i + 1}. ${l.preview}`);
          });
        }
      }
    }
    
    console.log('');
  }

  displayAllResults(prodResults, stagingResults, comparison, websites = []) {
    console.log('\n📊 COMPARISON RESULTS - ALL WEBSITES');
    console.log('=' .repeat(50));
    console.log(`🌐 Websites: ${websites.length} websites tested`);
    console.log('');
    
    console.log(`🏭 PRODUCTION: ${prodResults.success ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Tests: ${prodResults.passed} passed, ${prodResults.failed} failed, ${prodResults.skipped} skipped`);
    
    console.log(`\n🧪 STAGING: ${stagingResults.success ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Tests: ${stagingResults.passed} passed, ${stagingResults.failed} failed, ${stagingResults.skipped} skipped`);
    
    console.log(`\n🔍 OVERALL IDENTITY CHECK: ${comparison.overall.identical ? '✅ IDENTICAL' : '❌ NOT IDENTICAL'}`);
    
    if (!comparison.overall.identical) {
      console.log('\n🚨 OVERALL DIFFERENCES FOUND:');
      comparison.overall.differencesFound.forEach(diff => {
        console.log(`   • ${diff}`);
      });
    }

    // Show individual website results
    if (websites.length > 0) {
      console.log('\n📋 INDIVIDUAL WEBSITE RESULTS:');
      websites.forEach((website, index) => {
        const status = website.comparison.overall.identical ? '✅ IDENTICAL' : '❌ DIFFERENCES';
        console.log(`   ${index + 1}. ${website.test.websiteName}: ${status}`);
      });
    }
    
    console.log('');
  }

  generateReports(test, prodResults, stagingResults, comparison) {
    const outputDir = path.join(__dirname, '..', 'test-results');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const jsonFile = path.join(outputDir, `test-comparison-${timestamp}.json`);
    const htmlFile = path.join(outputDir, `test-comparison-${timestamp}.html`);

    // Generate JSON report
    const jsonReport = {
      timestamp: new Date().toISOString(),
      website: test.websiteName,
      production: prodResults,
      staging: stagingResults,
      comparison
    };

    fs.writeFileSync(jsonFile, JSON.stringify(jsonReport, null, 2));

    // Generate HTML report
    const htmlReport = this.generateHTMLReport(test, prodResults, stagingResults, comparison);
    fs.writeFileSync(htmlFile, htmlReport);

    console.log('📊 Reports generated:');
    console.log(`   JSON: file://${jsonFile}`);
    console.log(`   HTML: file://${htmlFile} (shift+click to open in browser)`);
  }

  generateAllReports(prodResults, stagingResults, comparison, websites = []) {
    const outputDir = path.join(__dirname, '..', 'test-results');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const jsonFile = path.join(outputDir, `test-comparison-all-${timestamp}.json`);
    const htmlFile = path.join(outputDir, `test-comparison-all-${timestamp}.html`);

    // Generate JSON report
    const jsonReport = {
      timestamp: new Date().toISOString(),
      websites: websites.map(w => w.test.websiteName),
      production: prodResults,
      staging: stagingResults,
      comparison,
      individualResults: websites
    };

    fs.writeFileSync(jsonFile, JSON.stringify(jsonReport, null, 2));

    // Generate HTML report
    const htmlReport = this.generateAllHTMLReport(prodResults, stagingResults, comparison, websites);
    fs.writeFileSync(htmlFile, htmlReport);

    console.log('📊 Reports generated:');
    console.log(`   JSON: file://${jsonFile}`);
    console.log(`   HTML: file://${htmlFile} (shift+click to open in browser)`);
  }

  generateHTMLReport(test, prodResults, stagingResults, comparison) {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Comparison Report - ${test.websiteName}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { background: #2c3e50; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .header h1 { margin: 0; font-size: 24px; }
        .header p { margin: 5px 0 0 0; opacity: 0.8; }
        .content { padding: 20px; }
        .section { margin-bottom: 30px; }
        .section h2 { color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
        .card { background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 6px; padding: 15px; }
        .card h3 { margin: 0 0 10px 0; color: #495057; }
        .metric { display: flex; justify-content: space-between; margin: 8px 0; padding: 5px 0; border-bottom: 1px solid #e9ecef; }
        .metric:last-child { border-bottom: none; }
        .metric-label { font-weight: 500; }
        .metric-value { font-family: monospace; }
        .positive { color: #28a745; }
        .negative { color: #dc3545; }
        .neutral { color: #6c757d; }
        .status { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
        .status.success { background: #d4edda; color: #155724; }
        .status.failure { background: #f8d7da; color: #721c24; }
        .summary { background: #e3f2fd; border: 1px solid #2196f3; border-radius: 6px; padding: 15px; margin-bottom: 20px; }
        .summary h3 { margin: 0 0 10px 0; color: #1976d2; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🧪 Test Comparison Report</h1>
            <p>Generated on ${new Date().toLocaleString()}</p>
            <div style="margin-top: 15px; padding: 10px; background: rgba(255,255,255,0.1); border-radius: 4px;">
                <h3 style="margin: 0 0 10px 0; color: #ecf0f1;">🌐 Tested Website</h3>
                <p style="margin: 5px 0; font-family: monospace; font-size: 14px;">
                    <strong>Name:</strong> ${test.websiteName}<br>
                    <strong>Production URL:</strong> <a href="${prodResults.websiteUrl}" target="_blank" style="color: #3498db;">${prodResults.websiteUrl}</a><br>
                    <strong>Staging URL:</strong> <a href="${stagingResults.websiteUrl}" target="_blank" style="color: #3498db;">${stagingResults.websiteUrl}</a>
                </p>
            </div>
        </div>
        
        <div class="content">
            <div class="summary">
                <h3>📋 Executive Summary</h3>
                <p><strong>Production:</strong> <span class="status ${prodResults.success ? 'success' : 'failure'}">${prodResults.success ? 'PASSED' : 'FAILED'}</span></p>
                <p><strong>Staging:</strong> <span class="status ${stagingResults.success ? 'success' : 'failure'}">${stagingResults.success ? 'PASSED' : 'FAILED'}</span></p>
                <p><strong>Identity Check:</strong> ${comparison.overall.identical ? '✅ IDENTICAL - Staging matches production' : '❌ NOT IDENTICAL - Differences detected!'}</p>
                ${!comparison.overall.identical ? `
                <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 4px; padding: 10px; margin-top: 10px;">
                    <h4 style="color: #721c24; margin: 0 0 10px 0;">🚨 Differences Found:</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        ${comparison.overall.differencesFound.map(diff => `<li style="color: #721c24;">${diff}</li>`).join('')}
                    </ul>
                </div>
                ` : ''}
            </div>
            
            <div class="section">
                <h2>📊 Test Results</h2>
                <div class="grid">
                    <div class="card">
                        <h3>🏭 Production Environment</h3>
                        <div class="metric">
                            <span class="metric-label">Status:</span>
                            <span class="metric-value ${prodResults.success ? 'positive' : 'negative'}">${prodResults.success ? 'PASSED' : 'FAILED'}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Passed:</span>
                            <span class="metric-value">${prodResults.passed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Failed:</span>
                            <span class="metric-value">${prodResults.failed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Skipped:</span>
                            <span class="metric-value">${prodResults.skipped}</span>
                        </div>
                    </div>
                    
                    <div class="card">
                        <h3>🧪 Staging Environment</h3>
                        <div class="metric">
                            <span class="metric-label">Status:</span>
                            <span class="metric-value ${stagingResults.success ? 'positive' : 'negative'}">${stagingResults.success ? 'PASSED' : 'FAILED'}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Passed:</span>
                            <span class="metric-value">${stagingResults.passed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Failed:</span>
                            <span class="metric-value">${stagingResults.failed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Skipped:</span>
                            <span class="metric-value">${stagingResults.skipped}</span>
                        </div>
                    </div>
                </div>
            </div>
            
            ${Object.keys(comparison.metrics).length > 0 ? `
            <div class="section">
                <h2>📈 Content Metrics Comparison</h2>
                <table class="comparison-table">
                    <thead>
                        <tr>
                            <th>Metric</th>
                            <th>Production</th>
                            <th>Staging</th>
                            <th>Difference</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${Object.entries(comparison.metrics).map(([key, value]) => `
                        <tr>
                            <td><strong>${key}</strong></td>
                            <td>${value.production}</td>
                            <td>${value.staging}</td>
                            <td class="${value.difference > 0 ? 'negative' : value.difference < 0 ? 'positive' : 'neutral'}">
                                ${value.difference > 0 ? '+' : ''}${value.difference}
                            </td>
                        </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            ` : ''}
            
            ${comparison.elementAnalysis && (comparison.elementAnalysis.paragraphs || comparison.elementAnalysis.links) ? `
            <div class="section">
                <h2>🔍 Detailed Element Analysis</h2>
                ${comparison.elementAnalysis.paragraphs ? `
                <div class="card" style="margin-bottom: 20px;">
                    <h3>📝 Paragraph Differences</h3>
                    ${comparison.elementAnalysis.paragraphs.missingInStaging.length > 0 ? `
                    <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 4px; padding: 10px; margin-bottom: 10px;">
                        <h4 style="color: #721c24; margin: 0 0 10px 0;">Missing in Staging (${comparison.elementAnalysis.paragraphs.missingInStaging.length}):</h4>
                        <ul style="margin: 0; padding-left: 20px;">
                            ${comparison.elementAnalysis.paragraphs.missingInStaging.map(p => `<li style="color: #721c24; margin-bottom: 5px;">"${p.preview}"</li>`).join('')}
                        </ul>
                    </div>
                    ` : ''}
                    ${comparison.elementAnalysis.paragraphs.extraInStaging.length > 0 ? `
                    <div style="background: #d1ecf1; border: 1px solid #bee5eb; border-radius: 4px; padding: 10px;">
                        <h4 style="color: #0c5460; margin: 0 0 10px 0;">Extra in Staging (${comparison.elementAnalysis.paragraphs.extraInStaging.length}):</h4>
                        <ul style="margin: 0; padding-left: 20px;">
                            ${comparison.elementAnalysis.paragraphs.extraInStaging.map(p => `<li style="color: #0c5460; margin-bottom: 5px;">"${p.preview}"</li>`).join('')}
                        </ul>
                    </div>
                    ` : ''}
                </div>
                ` : ''}
                
                ${comparison.elementAnalysis.links ? `
                <div class="card">
                    <h3>🔗 Link Differences</h3>
                    ${comparison.elementAnalysis.links.missingInStaging.length > 0 ? `
                    <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 4px; padding: 10px; margin-bottom: 10px;">
                        <h4 style="color: #721c24; margin: 0 0 10px 0;">Missing in Staging (${comparison.elementAnalysis.links.missingInStaging.length}):</h4>
                        <ul style="margin: 0; padding-left: 20px;">
                            ${comparison.elementAnalysis.links.missingInStaging.map(l => `<li style="color: #721c24; margin-bottom: 5px;">${l.preview}</li>`).join('')}
                        </ul>
                    </div>
                    ` : ''}
                    ${comparison.elementAnalysis.links.extraInStaging.length > 0 ? `
                    <div style="background: #d1ecf1; border: 1px solid #bee5eb; border-radius: 4px; padding: 10px;">
                        <h4 style="color: #0c5460; margin: 0 0 10px 0;">Extra in Staging (${comparison.elementAnalysis.links.extraInStaging.length}):</h4>
                        <ul style="margin: 0; padding-left: 20px;">
                            ${comparison.elementAnalysis.links.extraInStaging.map(l => `<li style="color: #0c5460; margin-bottom: 5px;">${l.preview}</li>`).join('')}
                        </ul>
                    </div>
                    ` : ''}
                </div>
                ` : ''}
            </div>
            ` : ''}
        </div>
    </div>
</body>
</html>
    `;
  }

  generateAllHTMLReport(prodResults, stagingResults, comparison, websites = []) {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Comparison Report - All Websites</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { background: #2c3e50; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
        .header h1 { margin: 0; font-size: 24px; }
        .header p { margin: 5px 0 0 0; opacity: 0.8; }
        .content { padding: 20px; }
        .section { margin-bottom: 30px; }
        .section h2 { color: #2c3e50; border-bottom: 2px solid #3498db; padding-bottom: 10px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
        .card { background: #f8f9fa; border: 1px solid #e9ecef; border-radius: 6px; padding: 15px; }
        .card h3 { margin: 0 0 10px 0; color: #495057; }
        .metric { display: flex; justify-content: space-between; margin: 8px 0; padding: 5px 0; border-bottom: 1px solid #e9ecef; }
        .metric:last-child { border-bottom: none; }
        .metric-label { font-weight: 500; }
        .metric-value { font-family: monospace; }
        .positive { color: #28a745; }
        .negative { color: #dc3545; }
        .neutral { color: #6c757d; }
        .status { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
        .status.success { background: #d4edda; color: #155724; }
        .status.failure { background: #f8d7da; color: #721c24; }
        .summary { background: #e3f2fd; border: 1px solid #2196f3; border-radius: 6px; padding: 15px; margin-bottom: 20px; }
        .summary h3 { margin: 0 0 10px 0; color: #1976d2; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🧪 Test Comparison Report - All Websites</h1>
            <p>Generated on ${new Date().toLocaleString()}</p>
            <div style="margin-top: 15px; padding: 10px; background: rgba(255,255,255,0.1); border-radius: 4px;">
                <h3 style="margin: 0 0 10px 0; color: #ecf0f1;">🌐 Tested Websites</h3>
                <p style="margin: 5px 0; font-family: monospace; font-size: 14px;">
                    <strong>Scope:</strong> All available test files<br>
                    <strong>Production URL:</strong> Multiple websites tested<br>
                    <strong>Staging URL:</strong> Multiple websites tested
                </p>
            </div>
        </div>
        
        <div class="content">
            <div class="summary">
                <h3>📋 Executive Summary</h3>
                <p><strong>Production:</strong> <span class="status ${prodResults.success ? 'success' : 'failure'}">${prodResults.success ? 'PASSED' : 'FAILED'}</span></p>
                <p><strong>Staging:</strong> <span class="status ${stagingResults.success ? 'success' : 'failure'}">${stagingResults.success ? 'PASSED' : 'FAILED'}</span></p>
                <p><strong>Identity Check:</strong> ${comparison.overall.identical ? '✅ IDENTICAL - Staging matches production' : '❌ NOT IDENTICAL - Differences detected!'}</p>
                ${!comparison.overall.identical ? `
                <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 4px; padding: 10px; margin-top: 10px;">
                    <h4 style="color: #721c24; margin: 0 0 10px 0;">🚨 Differences Found:</h4>
                    <ul style="margin: 0; padding-left: 20px;">
                        ${comparison.overall.differencesFound.map(diff => `<li style="color: #721c24;">${diff}</li>`).join('')}
                    </ul>
                </div>
                ` : ''}
            </div>
            
            <div class="section">
                <h2>📊 Test Results</h2>
                <div class="grid">
                    <div class="card">
                        <h3>🏭 Production Environment</h3>
                        <div class="metric">
                            <span class="metric-label">Status:</span>
                            <span class="metric-value ${prodResults.success ? 'positive' : 'negative'}">${prodResults.success ? 'PASSED' : 'FAILED'}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Passed:</span>
                            <span class="metric-value">${prodResults.passed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Failed:</span>
                            <span class="metric-value">${prodResults.failed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Skipped:</span>
                            <span class="metric-value">${prodResults.skipped}</span>
                        </div>
                    </div>
                    
                    <div class="card">
                        <h3>🧪 Staging Environment</h3>
                        <div class="metric">
                            <span class="metric-label">Status:</span>
                            <span class="metric-value ${stagingResults.success ? 'positive' : 'negative'}">${stagingResults.success ? 'PASSED' : 'FAILED'}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Passed:</span>
                            <span class="metric-value">${stagingResults.passed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Failed:</span>
                            <span class="metric-value">${stagingResults.failed}</span>
                        </div>
                        <div class="metric">
                            <span class="metric-label">Tests Skipped:</span>
                            <span class="metric-value">${stagingResults.skipped}</span>
                        </div>
                    </div>
                </div>
            </div>
            
            ${Object.keys(comparison.metrics).length > 0 ? `
            <div class="section">
                <h2>📈 Content Metrics Comparison</h2>
                <table class="comparison-table">
                    <thead>
                        <tr>
                            <th>Metric</th>
                            <th>Production</th>
                            <th>Staging</th>
                            <th>Difference</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${Object.entries(comparison.metrics).map(([key, value]) => `
                        <tr>
                            <td><strong>${key}</strong></td>
                            <td>${value.production}</td>
                            <td>${value.staging}</td>
                            <td class="${value.difference > 0 ? 'negative' : value.difference < 0 ? 'positive' : 'neutral'}">
                                ${value.difference > 0 ? '+' : ''}${value.difference}
                            </td>
                        </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            ` : ''}
        </div>
    </div>
</body>
</html>
    `;
  }
}

// Run if this script is executed directly
if (require.main === module) {
  const comparator = new InteractiveTestComparator();
  comparator.run().catch(console.error);
}

module.exports = InteractiveTestComparator;
