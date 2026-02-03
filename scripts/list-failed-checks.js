#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

class FailedChecksLister {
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

  async getLatestWorkflowRun() {
    const githubToken = process.env.GITHUB_TOKEN;
    if (!githubToken) {
      console.log('❌ GITHUB_TOKEN environment variable is required');
      console.log('   Set it with: export GITHUB_TOKEN=your_token_here');
      process.exit(1);
    }

    const { owner, repo, workflowId } = this.config;

    try {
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
    } catch (error) {
      console.error('❌ Error fetching workflow run:', error.message);
      process.exit(1);
    }
  }

  async downloadWorkflowArtifacts(runId) {
    const githubToken = process.env.GITHUB_TOKEN;
    const { owner, repo } = this.config;

    try {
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
      return artifactsData.artifacts;
    } catch (error) {
      console.error('❌ Error fetching artifacts:', error.message);
      process.exit(1);
    }
  }

  async getWorkflowLogs(runId) {
    const githubToken = process.env.GITHUB_TOKEN;
    const { owner, repo } = this.config;

    try {
      // First, get the jobs for this workflow run
      const jobsResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/runs/${runId}/jobs`, {
        headers: {
          'Authorization': `token ${githubToken}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!jobsResponse.ok) {
        throw new Error(`GitHub API error: ${jobsResponse.status} ${jobsResponse.statusText}`);
      }

      const jobsData = await jobsResponse.json();
      const jobs = jobsData.jobs || [];

      // Find the HTML size check job
      const htmlSizeJob = jobs.find(job => 
        job.name.includes('HTML Size') || job.name.includes('html-size')
      );

      if (!htmlSizeJob) {
        console.log('⚠️ No HTML size check job found');
        return null;
      }

      // Get the logs for this specific job
      const logsResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/actions/jobs/${htmlSizeJob.id}/logs`, {
        headers: {
          'Authorization': `token ${githubToken}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!logsResponse.ok) {
        throw new Error(`GitHub API error: ${logsResponse.status} ${logsResponse.statusText}`);
      }

      return await logsResponse.text();
    } catch (error) {
      console.error('❌ Error fetching workflow logs:', error.message);
      return null;
    }
  }

  parseHTMLSizeCheckOutput(output) {
    const lines = output.split('\n');
    const failedWebsites = [];
    const errorWebsites = [];
    const passedWebsites = [];

    for (const line of lines) {
      // Look for FAIL entries with size information
      if (line.includes(' -> FAILED') || line.includes(' -> FAIL')) {
        // Format: domain.com/path -> ProdDevTestLink: X.XXMB vs StagingDevTestLink: Y.YYMB -> FAILED (diff: Z.ZZMB)
        let match = line.match(/^([^\s]+)\s*->\s*ProdDevTestLink:\s*([\d.]+MB)\s*vs\s*StagingDevTestLink:\s*([\d.]+MB)\s*->\s*FAILED\s*\(diff:\s*([\d.]+MB)\)/);
        if (match) {
          const domainPath = match[1].trim();
          const prodSize = match[2];
          const stagingSize = match[3];
          const diff = match[4];
          failedWebsites.push({
            domain: domainPath,
            prodSize,
            stagingSize,
            diff
          });
          continue;
        }
        
        // Format with timestamp: timestamp domain.com/path -> ProdDevTestLink: X.XXMB vs StagingDevTestLink: Y.YYMB -> FAILED (diff: Z.ZZMB)
        match = line.match(/^\d{4}-\d{2}-\d{2}T[\d:.-]+Z\s+([^\s]+)\s*->\s*ProdDevTestLink:\s*([\d.]+MB)\s*vs\s*StagingDevTestLink:\s*([\d.]+MB)\s*->\s*FAILED\s*\(diff:\s*([\d.]+MB)\)/);
        if (match) {
          const domainPath = match[1].trim();
          const prodSize = match[2];
          const stagingSize = match[3];
          const diff = match[4];
          failedWebsites.push({
            domain: domainPath,
            prodSize,
            stagingSize,
            diff
          });
          continue;
        }
        
        // Fallback for other FAIL formats without size info
        match = line.match(/^([^\s]+)\s*->\s*[^->]+\s*->\s*FAIL/);
        if (match) {
          const domainPath = match[1].trim();
          failedWebsites.push({
            domain: domainPath,
            prodSize: 'N/A',
            stagingSize: 'N/A',
            diff: 'N/A'
          });
          continue;
        }
      }
      
      // Look for ERROR entries
      if (line.includes(' -> ERROR')) {
        let match = line.match(/^([^\s]+)\s*->\s*[^->]+\s*->\s*ERROR/);
        if (match) {
          const domainPath = match[1].trim();
          errorWebsites.push({
            domain: domainPath,
            prodSize: 'N/A',
            stagingSize: 'N/A',
            diff: 'N/A'
          });
          continue;
        }
      }
      
      // Look for CORRECT entries with size information
      if (line.includes(' -> CORRECT')) {
        // Format: domain.com/path -> ProdDevTestLink: X.XXMB vs StagingDevTestLink: Y.YYMB -> CORRECT
        let match = line.match(/^([^\s]+)\s*->\s*ProdDevTestLink:\s*([\d.]+MB)\s*vs\s*StagingDevTestLink:\s*([\d.]+MB)\s*->\s*CORRECT/);
        if (match) {
          const domainPath = match[1].trim();
          const prodSize = match[2];
          const stagingSize = match[3];
          passedWebsites.push({
            domain: domainPath,
            prodSize,
            stagingSize,
            diff: '0.0000MB'
          });
          continue;
        }
        
        // Format with timestamp: timestamp domain.com/path -> ProdDevTestLink: X.XXMB vs StagingDevTestLink: Y.YYMB -> CORRECT
        match = line.match(/^\d{4}-\d{2}-\d{2}T[\d:.-]+Z\s+([^\s]+)\s*->\s*ProdDevTestLink:\s*([\d.]+MB)\s*vs\s*StagingDevTestLink:\s*([\d.]+MB)\s*->\s*CORRECT/);
        if (match) {
          const domainPath = match[1].trim();
          const prodSize = match[2];
          const stagingSize = match[3];
          passedWebsites.push({
            domain: domainPath,
            prodSize,
            stagingSize,
            diff: '0.0000MB'
          });
          continue;
        }
        
        // Fallback for other CORRECT formats without size info
        match = line.match(/^([^\s]+)\s*->\s*[^->]+\s*->\s*CORRECT/);
        if (match) {
          const domainPath = match[1].trim();
          passedWebsites.push({
            domain: domainPath,
            prodSize: 'N/A',
            stagingSize: 'N/A',
            diff: 'N/A'
          });
          continue;
        }
      }
    }

    // Clean up timestamps from domain names
    const cleanDomain = (item) => {
      const cleanedDomain = item.domain.replace(/^\d{4}-\d{2}-\d{2}T[\d:.-]+Z\s+/, '');
      return {
        ...item,
        domain: cleanedDomain
      };
    };

    return {
      failed: failedWebsites.map(cleanDomain),
      errors: errorWebsites.map(cleanDomain),
      passed: passedWebsites.map(cleanDomain)
    };
  }

  formatResults(results, workflowRun) {
    console.log('📋 HTML Size Check Results');
    console.log('=' .repeat(50));
    console.log(`🕒 Workflow Run: ${workflowRun.id}`);
    console.log(`📅 Created: ${new Date(workflowRun.created_at).toLocaleString()}`);
    console.log(`🔄 Status: ${workflowRun.status}`);
    console.log(`✅ Conclusion: ${workflowRun.conclusion || 'N/A'}`);
    console.log(`🔗 URL: ${workflowRun.html_url}`);
    console.log('');

    if (results.failed.length > 0) {
      console.log(`❌ FAILED (${results.failed.length} websites):`);
      results.failed.forEach(website => {
        if (website.prodSize !== 'N/A') {
          console.log(`   • ${website.domain}`);
          console.log(`     Production: ${website.prodSize} | Staging: ${website.stagingSize} | Diff: ${website.diff}`);
        } else {
          console.log(`   • ${website.domain}`);
        }
      });
      console.log('');
    }

    if (results.errors.length > 0) {
      console.log(`🚨 ERRORS (${results.errors.length} websites):`);
      results.errors.forEach(website => {
        if (website.prodSize !== 'N/A') {
          console.log(`   • ${website.domain}`);
          console.log(`     Production: ${website.prodSize} | Staging: ${website.stagingSize} | Diff: ${website.diff}`);
        } else {
          console.log(`   • ${website.domain}`);
        }
      });
      console.log('');
    }

    if (results.passed.length > 0) {
      console.log(`✅ PASSED (${results.passed.length} websites):`);
      if (results.passed.length <= 10) {
        results.passed.forEach(website => {
          if (website.prodSize !== 'N/A') {
            console.log(`   • ${website.domain} (${website.prodSize} vs ${website.stagingSize})`);
          } else {
            console.log(`   • ${website.domain}`);
          }
        });
      } else {
        results.passed.slice(0, 10).forEach(website => {
          if (website.prodSize !== 'N/A') {
            console.log(`   • ${website.domain} (${website.prodSize} vs ${website.stagingSize})`);
          } else {
            console.log(`   • ${website.domain}`);
          }
        });
        console.log(`   ... and ${results.passed.length - 10} more`);
      }
      console.log('');
    }

    const total = results.failed.length + results.errors.length + results.passed.length;
    console.log(`📊 Summary: ${total} total websites`);
    console.log(`   ❌ Failed: ${results.failed.length}`);
    console.log(`   🚨 Errors: ${results.errors.length}`);
    console.log(`   ✅ Passed: ${results.passed.length}`);

    if (results.failed.length > 0 || results.errors.length > 0) {
      console.log('');
      console.log('🧪 To test these failed websites, run:');
      console.log('   make test-compare-interactive');
    }
  }

  async run() {
    console.log('📋 Fetching last failed HTML checks from GitHub Actions...');
    console.log('');

    try {
      // Get the latest workflow run
      const workflowRun = await this.getLatestWorkflowRun();
      if (!workflowRun) {
        console.log('❌ No recent workflow runs found');
        return;
      }

      // Get workflow logs
      const logs = await this.getWorkflowLogs(workflowRun.id);
      if (!logs) {
        console.log('❌ Could not fetch workflow logs');
        return;
      }


      // Parse the results
      const results = this.parseHTMLSizeCheckOutput(logs);

      // Format and display results
      this.formatResults(results, workflowRun);

    } catch (error) {
      console.error('❌ Error:', error.message);
      process.exit(1);
    }
  }
}

// Run if this script is executed directly
if (require.main === module) {
  const lister = new FailedChecksLister();
  lister.run();
}

module.exports = FailedChecksLister;
