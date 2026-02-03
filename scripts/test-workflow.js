#!/usr/bin/env node

const readline = require('readline');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

class TestWorkflow {
  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
  }

  async askQuestion(question) {
    return new Promise((resolve) => {
      this.rl.question(question, (answer) => {
        resolve(answer.trim());
      });
    });
  }

  async run() {
    console.log('🚀 Starting HTML Size Check Testing Workflow');
    console.log('=' .repeat(50));
    console.log('');

    try {
      // Step 1: Get the list of failed websites
      console.log('📋 Step 1: Fetching failed HTML size checks...');
      const listOutput = execSync('node scripts/list-failed-checks.js', { 
        encoding: 'utf8',
        stdio: 'pipe'
      });
      
      console.log(listOutput);
      console.log('');

      // Step 2: Parse the failed websites from the output
      const failedWebsites = this.parseFailedWebsites(listOutput);
      
      if (failedWebsites.length === 0) {
        console.log('✅ No failed websites found! All tests passed.');
        this.rl.close();
        return;
      }

      // Step 3: Ask user for testing approach
      console.log('🧪 Step 2: Choose testing approach for failed websites');
      console.log('');
      console.log('Available options:');
      console.log('  1. Live Testing: Test production vs staging environments');
      console.log('  2. Artifact Testing: Test downloaded HTML artifacts against each other');
      console.log('');

      const choice = await this.askQuestion('Enter your choice (1 or 2): ');
      
      if (choice === '1') {
        await this.runLiveTesting(failedWebsites);
      } else if (choice === '2') {
        await this.runArtifactTesting(failedWebsites);
      } else {
        console.log('❌ Invalid choice. Please run the workflow again and choose 1 or 2.');
        this.rl.close();
        return;
      }

    } catch (error) {
      console.error('❌ Error in workflow:', error.message);
    } finally {
      this.rl.close();
    }
  }

  parseFailedWebsites(output) {
    const lines = output.split('\n');
    const failedWebsites = [];
    let inFailedSection = false;

    for (const line of lines) {
      if (line.includes('❌ FAILED')) {
        inFailedSection = true;
        continue;
      }
      
      if (inFailedSection && line.includes('✅ PASSED')) {
        break;
      }
      
      if (inFailedSection && line.includes('• ')) {
        const domainMatch = line.match(/•\s+(.+)/);
        if (domainMatch) {
          const domain = domainMatch[1].trim();
          // Skip size info lines (they start with spaces)
          if (!domain.startsWith('Production:') && !domain.startsWith('Staging:')) {
            failedWebsites.push(domain);
          }
        }
      }
    }

    return failedWebsites;
  }

  async runLiveTesting(failedWebsites) {
    console.log('');
    console.log('🌐 Running Live Testing (Production vs Staging)...');
    console.log('');

    for (const website of failedWebsites) {
      console.log(`🔍 Testing: ${website}`);
      
      // Check if we have a test for this website
      const testFile = this.findTestFile(website);
      
      if (!testFile) {
        console.log(`⚠️  WARNING: No test found for ${website}`);
        console.log(`   Please create a test file in tests/ directory for this website.`);
        console.log('');
        continue;
      }

      console.log(`   Found test: ${testFile}`);
      
      try {
        // Run the comparison test for this specific website
        console.log(`   Running production vs staging comparison...`);
        
        // For now, we'll run the general comparison test
        // In the future, this could be enhanced to run specific website tests
        execSync('make test-compare', { 
          stdio: 'inherit',
          cwd: process.cwd()
        });
        
        console.log(`   ✅ Completed testing for ${website}`);
        
      } catch (error) {
        console.log(`   ❌ Error testing ${website}: ${error.message}`);
      }
      
      console.log('');
    }
  }

  async runArtifactTesting(failedWebsites) {
    console.log('');
    console.log('📦 Running Artifact Testing (Downloaded HTML vs HTML)...');
    console.log('');

    for (const website of failedWebsites) {
      console.log(`🔍 Testing: ${website}`);
      
      // Check if we have a test for this website
      const testFile = this.findTestFile(website);
      
      if (!testFile) {
        console.log(`⚠️  WARNING: No test found for ${website}`);
        console.log(`   Please create a test file in tests/ directory for this website.`);
        console.log('');
        continue;
      }

      console.log(`   Found test: ${testFile}`);
      
      try {
        // Run the failed websites testing (artifact-based)
        console.log(`   Running artifact-based comparison...`);
        
        execSync('make test-compare-interactive', { 
          stdio: 'inherit',
          cwd: process.cwd()
        });
        
        console.log(`   ✅ Completed artifact testing for ${website}`);
        
      } catch (error) {
        console.log(`   ❌ Error testing ${website}: ${error.message}`);
      }
      
      console.log('');
    }
  }

  findTestFile(website) {
    const testsDir = path.join(__dirname, '..', 'tests');
    
    if (!fs.existsSync(testsDir)) {
      return null;
    }

    const files = fs.readdirSync(testsDir);
    
    // Extract domain from website URL
    const domain = this.extractDomain(website);
    
    // Look for test files that might match this website
    for (const file of files) {
      if (file.endsWith('.spec.js')) {
        const fileName = file.toLowerCase();
        const domainLower = domain.toLowerCase();
        
        // Check if the test file name contains the domain
        if (fileName.includes(domainLower.replace(/\./g, '-')) || 
            fileName.includes(domainLower.replace(/\./g, '_'))) {
          return file;
        }
        
        // Add special cases for domain name variations if needed
        // Example:
        // if (domainLower.includes('example-domain.com') && 
        //     fileName.includes('example-domain')) {
        //   return file;
        // }
      }
    }
    
    return null;
  }

  extractDomain(website) {
    // Extract domain from various URL formats
    let domain = website;
    
    // Remove protocol if present
    domain = domain.replace(/^https?:\/\//, '');
    
    // Remove path and query parameters
    domain = domain.split('/')[0];
    domain = domain.split('?')[0];
    
    return domain;
  }
}

// Run if this script is executed directly
if (require.main === module) {
  const workflow = new TestWorkflow();
  workflow.run().catch(console.error);
}

module.exports = TestWorkflow;
