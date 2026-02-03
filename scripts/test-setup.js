#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('🧪 Testing E2E Test Setup...');
console.log('=' .repeat(40));

// Check if required files exist
const requiredFiles = [
  '../tests/content/example-website-detailed.spec.js',
  '../playwright.config.js',
  '../package.json',
  '../Makefile'
];

console.log('\n📁 Checking required files:');
let allFilesExist = true;

requiredFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  const exists = fs.existsSync(filePath);
  console.log(`   ${exists ? '✅' : '❌'} ${file}`);
  if (!exists) allFilesExist = false;
});

// Check if scripts directory exists
const scriptsDir = path.join(__dirname);
const scriptsExists = fs.existsSync(scriptsDir);
console.log(`   ${scriptsExists ? '✅' : '❌'} scripts/ directory`);

// Check if test-compare.js is executable
const testComparePath = path.join(__dirname, 'test-compare.js');
const testCompareExists = fs.existsSync(testComparePath);
console.log(`   ${testCompareExists ? '✅' : '❌'} test-compare.js script`);

if (testCompareExists) {
  try {
    const stats = fs.statSync(testComparePath);
    const isExecutable = !!(stats.mode & parseInt('111', 8));
    console.log(`   ${isExecutable ? '✅' : '❌'} test-compare.js is executable`);
  } catch (e) {
    console.log(`   ❌ Could not check test-compare.js permissions`);
  }
}

// Check package.json for required dependencies
console.log('\n📦 Checking dependencies:');
try {
  const packageJsonPath = path.join(__dirname, '..', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  const requiredDeps = ['@playwright/test'];
  requiredDeps.forEach(dep => {
    const hasDep = packageJson.devDependencies && packageJson.devDependencies[dep];
    console.log(`   ${hasDep ? '✅' : '❌'} ${dep} ${hasDep ? `(${hasDep})` : '(missing)'}`);
  });
  
  // Check scripts
  const requiredScripts = ['test'];
  requiredScripts.forEach(script => {
    const hasScript = packageJson.scripts && packageJson.scripts[script];
    console.log(`   ${hasScript ? '✅' : '❌'} npm script: ${script}`);
  });
  
} catch (e) {
  console.log(`   ❌ Could not read package.json: ${e.message}`);
}

// Check Makefile for test-compare target
console.log('\n🔧 Checking Makefile:');
try {
  const makefilePath = path.join(__dirname, '..', 'Makefile');
  const makefileContent = fs.readFileSync(makefilePath, 'utf8');
  
  const hasTestCompare = makefileContent.includes('test-compare:');
  const hasNodeScript = makefileContent.includes('node scripts/test-compare.js');
  
  console.log(`   ${hasTestCompare ? '✅' : '❌'} test-compare target`);
  console.log(`   ${hasNodeScript ? '✅' : '❌'} calls node scripts/test-compare.js`);
  
} catch (e) {
  console.log(`   ❌ Could not read Makefile: ${e.message}`);
}

console.log('\n' + '='.repeat(40));
if (allFilesExist && scriptsExists && testCompareExists) {
  console.log('✅ Setup looks good! You can now run:');
  console.log('   make test-compare');
  console.log('   or');
  console.log('   node scripts/test-compare.js');
} else {
  console.log('❌ Setup incomplete. Please check the missing files above.');
}
console.log('=' .repeat(40));
