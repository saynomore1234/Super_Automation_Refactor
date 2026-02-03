#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

class WorkflowFinder {
  constructor() {
    this.configDir = path.join(__dirname, '..', 'config');
    this.loadConfig();
  }

  loadConfig() {
    const configPath = path.join(this.configDir, 'github.json');
    try {
      this.config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch (error) {
      console.log('❌ Could not load GitHub config. Please run: make setup-github');
      process.exit(1);
    }
  }

  async listWorkflows() {
    const githubToken = process.env.GITHUB_TOKEN;
    if (!githubToken) {
      console.log('❌ GITHUB_TOKEN environment variable is required');
      console.log('   Set it with: export GITHUB_TOKEN=your_token_here');
      process.exit(1);
    }

    const { owner, repo } = this.config;

    try {
      const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/workflows`, {
        headers: {
          'Authorization': `token ${githubToken}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data.workflows;
    } catch (error) {
      console.error('❌ Error fetching workflows:', error.message);
      process.exit(1);
    }
  }

  async run() {
    console.log('🔍 Finding available workflows in GitHub repository...');
    console.log('');

    try {
      const workflows = await this.listWorkflows();
      
      console.log(`📋 Available workflows in ${this.config.owner}/${this.config.repo}:`);
      console.log('=' .repeat(60));
      
      if (workflows.length === 0) {
        console.log('❌ No workflows found in this repository');
        return;
      }

      workflows.forEach((workflow, index) => {
        console.log(`${index + 1}. ${workflow.name}`);
        console.log(`   ID: ${workflow.id}`);
        console.log(`   Path: ${workflow.path}`);
        console.log(`   State: ${workflow.state}`);
        console.log(`   Created: ${new Date(workflow.created_at).toLocaleDateString()}`);
        console.log(`   Updated: ${new Date(workflow.updated_at).toLocaleDateString()}`);
        console.log('');
      });

      // Look for HTML size check related workflows
      const htmlSizeWorkflows = workflows.filter(w => 
        w.name.toLowerCase().includes('html') || 
        w.name.toLowerCase().includes('size') ||
        w.name.toLowerCase().includes('check') ||
        w.name.toLowerCase().includes('staging')
      );

      if (htmlSizeWorkflows.length > 0) {
        console.log('🎯 Workflows that might be related to HTML size checking:');
        console.log('=' .repeat(60));
        htmlSizeWorkflows.forEach(workflow => {
          console.log(`✅ ${workflow.name}`);
          console.log(`   ID: ${workflow.id}`);
          console.log(`   Path: ${workflow.path}`);
          console.log('');
        });

        console.log('💡 To update your config, run:');
        console.log('   make setup-github');
        console.log('   Then use one of the workflow names above.');
      } else {
        console.log('⚠️  No workflows found that seem related to HTML size checking.');
        console.log('   You may need to check the workflow names manually.');
      }

    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
  }
}

// Run if this script is executed directly
if (require.main === module) {
  const finder = new WorkflowFinder();
  finder.run();
}

module.exports = WorkflowFinder;
