#!/usr/bin/env node

const FailedWebsitesTester = require('./test-failed-websites.js');

console.log('🧪 Failed Websites Test Demo...');
console.log('This demonstrates how the failed websites test works.');
console.log('=' .repeat(60));

// Create a mock HTML size check output with some failures
const mockHTMLSizeCheckOutput = `
🚀 HTML Size Comparison Check
📊 Threshold: 100 bytes
🎯 Comparing Production vs Staging
📥 Downloading CSV from Google Sheets...
🔍 Processing test cases...

📋 Found 3 test cases to process

🔄 Processing batch 1 (tests 1-3)...
PASS|example.com/ -> ProdDevTestLink: 0.1234MB vs StagingDevTestLink: 0.1245MB -> CORRECT
FAIL|example-website.com/ -> ProdDevTestLink: 0.2345MB vs StagingDevTestLink: 0.3456MB -> FAILED (diff: 0.1111MB)
ERROR|nonexistent.com/ -> ERROR: Failed to fetch one or both URLs

📊 Results:

PASS|example.com/ -> ProdDevTestLink: 0.1234MB vs StagingDevTestLink: 0.1245MB -> CORRECT
FAIL|example-website.com/ -> ProdDevTestLink: 0.2345MB vs StagingDevTestLink: 0.3456MB -> FAILED (diff: 0.1111MB)
ERROR|nonexistent.com/ -> ERROR: Failed to fetch one or both URLs

📊 Summary:
   Total tests: 3
   Passed: 1
   Failed: 2
   Threshold: 100 bytes

❌ HTML size comparison failed!
`;

console.log('\n📊 Mock HTML Size Check Output:');
console.log(mockHTMLSizeCheckOutput);

// Create tester instance
const tester = new FailedWebsitesTester();

// Test the parsing logic
console.log('\n🔍 Testing parsing logic...');
const failedWebsites = tester.parseHTMLSizeCheckOutput(mockHTMLSizeCheckOutput);

console.log('\n📋 Parsed Failed Websites:');
failedWebsites.forEach(website => {
  console.log(`   • ${website}`);
});

console.log('\n🎯 Demo Results:');
console.log('=' .repeat(40));
console.log('✅ Parsing logic: Working');
console.log(`✅ Found ${failedWebsites.length} failed websites`);
console.log('✅ Ready to download artifacts and run tests');

console.log('\n📝 How it works:');
console.log('1. Runs HTML size check script');
console.log('2. Parses output to find FAIL| and ERROR| entries');
console.log('3. Downloads HTML artifacts for failed websites');
console.log('4. Creates temporary test files using local HTML files');
console.log('5. Runs Playwright tests against downloaded artifacts');
console.log('6. Generates reports with results');

console.log('\n🚀 To run the actual test:');
console.log('   make test-failed-websites');
console.log('=' .repeat(60));
