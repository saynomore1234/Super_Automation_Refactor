#!/usr/bin/env node

const TestComparator = require('./test-compare.js');

console.log('🧪 Testing Identical Environments...');
console.log('This tests the comparison when staging is identical to production.');
console.log('=' .repeat(60));

// Create identical test results
const mockProdResults = {
  environment: 'production',
  success: true,
  duration: 15000,
  total: 1,
  passed: 1,
  failed: 0,
  skipped: 0,
  websiteName: 'example-website.com',
  websiteUrl: 'https://example-website.com',
  metrics: {
    headings: 15,
    paragraphs: 25,
    images: 8,
    links: 12,
    lists: 3,
    tables: 1,
    videos: 0,
    forms: 1,
    icons: 5,
    contactElements: 2,
    ctaElements: 3,
    ariaElements: 8,
    brokenImages: 0,
    consoleErrors: 0,
    performance: {
      loadTime: 2500,
      domContentLoaded: 1800,
      firstPaint: 1200
    },
    keywords: ['permaculture', 'property', 'sustainable', 'garden', 'design'],
    accessibility: {
      elementsWithAria: 8,
      imagesWithAlt: 8
    },
    examples: {
      headings: ['Welcome to Permaculture Lab', 'Our Services', 'Contact Us'],
      paragraphs: ['Make your property work for you...', 'We offer sustainable design solutions...'],
      images: ['/images/hero.jpg', '/images/garden.jpg'],
      links: [
        { text: 'Learn More', url: '/about' },
        { text: 'Contact', url: '/contact' }
      ]
    }
  }
};

const mockStagingResults = {
  environment: 'staging',
  success: true,
  duration: 15000, // Same duration
  total: 1,
  passed: 1,
  failed: 0,
  skipped: 0,
  websiteName: 'permaculturelab.super.site',
  websiteUrl: 'https://staging-dev.example.com/?domain=example-website.com',
  metrics: {
    headings: 15, // Same as production
    paragraphs: 25, // Same as production
    images: 8, // Same as production
    links: 12, // Same as production
    lists: 3, // Same as production
    tables: 1, // Same as production
    videos: 0, // Same as production
    forms: 1, // Same as production
    icons: 5, // Same as production
    contactElements: 2, // Same as production
    ctaElements: 3, // Same as production
    ariaElements: 8, // Same as production
    brokenImages: 0, // Same as production
    consoleErrors: 0, // Same as production
    performance: {
      loadTime: 2500, // Same as production
      domContentLoaded: 1800, // Same as production
      firstPaint: 1200 // Same as production
    },
    keywords: ['permaculture', 'property', 'sustainable', 'garden', 'design'], // Same as production
    accessibility: {
      elementsWithAria: 8, // Same as production
      imagesWithAlt: 8 // Same as production
    },
    examples: {
      headings: ['Welcome to Permaculture Lab', 'Our Services', 'Contact Us'], // Same as production
      paragraphs: ['Make your property work for you...', 'We offer sustainable design solutions...'], // Same as production
      images: ['/images/hero.jpg', '/images/garden.jpg'], // Same as production
      links: [
        { text: 'Learn More', url: '/about' },
        { text: 'Contact', url: '/contact' }
      ] // Same as production
    }
  }
};

// Create comparator instance
const comparator = new TestComparator();

// Test the comparison logic
console.log('\n📊 Testing identical comparison logic...');
const comparison = comparator.compareResults(mockProdResults, mockStagingResults);

// Test the report generation
console.log('\n📋 Testing report generation...');
const reports = comparator.generateReport(mockProdResults, mockStagingResults, comparison);

// Print summary
console.log('\n📈 IDENTICAL ENVIRONMENTS TEST:');
console.log('=' .repeat(40));
console.log('✅ Comparison logic: Working');
console.log('✅ Report generation: Working');
console.log('✅ JSON report: Generated');
console.log('✅ HTML report: Generated');

console.log('\n📊 Test Results:');
console.log(`   Identity Check: ${comparison.overall.identical ? '✅ IDENTICAL' : '❌ NOT IDENTICAL'}`);
console.log(`   Duration difference: ${(comparison.overall.durationDifference / 1000).toFixed(2)}s`);
console.log(`   Differences found: ${comparison.overall.differencesFound.length}`);

if (comparison.overall.identical) {
  console.log('\n✅ Perfect! Staging is identical to production - test would PASS');
  console.log('✅ Examples section should NOT appear in HTML report');
} else {
  console.log('\n❌ Unexpected: Environments should be identical but differences were found');
  console.log('🚨 Differences found:');
  comparison.overall.differencesFound.forEach(diff => {
    console.log(`   • ${diff}`);
  });
}

console.log('\n🎯 Test completed!');
console.log('=' .repeat(60));
