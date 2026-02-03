#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function setupGitHubConfig() {
  console.log('🔧 GitHub Configuration Setup');
  console.log('=' .repeat(40));
  console.log('This will help you configure the GitHub repository details');
  console.log('for downloading HTML size check artifacts.\n');

  try {
    const owner = await question('GitHub organization/username: ');
    const repo = await question('Repository name: ');
    const workflowName = await question('Workflow name (default: html-size-check): ') || 'html-size-check';

    const config = {
      owner: owner.trim(),
      repo: repo.trim(),
      workflowName: workflowName.trim(),
      description: "GitHub repository configuration for downloading HTML size check artifacts"
    };

    const configDir = path.join(__dirname, '..', 'config');
    const configPath = path.join(configDir, 'github.json');

    // Ensure config directory exists
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }

    // Write config file
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

    console.log('\n✅ Configuration saved!');
    console.log(`📁 Config file: ${configPath}`);
    console.log('\n📋 Configuration:');
    console.log(`   Owner: ${config.owner}`);
    console.log(`   Repository: ${config.repo}`);
    console.log(`   Workflow: ${config.workflowName}`);

    console.log('\n🔑 Next steps:');
    console.log('1. Set your GitHub token: export GITHUB_TOKEN=your_token_here');
    console.log('2. Run: make test-compare-interactive');

  } catch (error) {
    console.error('❌ Setup failed:', error.message);
  } finally {
    rl.close();
  }
}

// Run setup if this script is executed directly
if (require.main === module) {
  setupGitHubConfig();
}

module.exports = setupGitHubConfig;
