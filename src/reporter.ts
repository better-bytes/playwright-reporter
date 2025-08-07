import {
  Reporter,
  TestCase,
  TestResult,
  FullConfig,
  Suite,
  FullResult
} from '@playwright/test/reporter';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface TestInfo {
  case_name: string;
  case_id: string | null;
  result: 'pass' | 'failed' | 'skipped' | 'interrupted';
  retried_num: number;
  duration_ms: number;
  error?: string;
  report_file_name?: string;
}

export interface ReporterOptions {
  outputFile?: string;
  verbose?: boolean;
}

class BetterBytesReporter implements Reporter {
  private testResults: TestInfo[] = [];
  private options: ReporterOptions;
  private retryCount: Map<string, number> = new Map();

  constructor(options: ReporterOptions = {}) {
    this.options = options;
  }

  onBegin(_config: FullConfig, _suite: Suite) {
    if (this.options.verbose) {
      console.log('Better Bytes Reporter: Starting test run');
    }
  }

  onTestBegin(test: TestCase, result: TestResult) {
    const testKey = this.getTestKey(test);
    if (result.retry > 0) {
      this.retryCount.set(testKey, result.retry);
    }
  }

  async onTestEnd(test: TestCase, result: TestResult) {
    const testInfo = this.extractTestInfo(test, result);
    
    // Handle test report attachments if HTML reporting is enabled
    if (process.env.BBREPORT_HTML_ENABLE === 'true' && 
        process.env.BBREPORT_WWW_PATH && 
        process.env.BBREPORT_BASE_URL) {
      const reportFileName = await this.moveTestReport(test, result);
      if (reportFileName) {
        testInfo.report_file_name = reportFileName;
      }
    }
    
    this.testResults.push(testInfo);

    if (this.options.verbose) {
      console.log(`Test completed: ${testInfo.case_name} - ${testInfo.result}`);
    }
  }

  async onEnd(result: FullResult) {
    const report = {
      metadata: {
        status: result.status,
        start_time: result.startTime,
        duration: result.duration,
        total_tests: this.testResults.length,
        passed: this.testResults.filter(t => t.result === 'pass').length,
        failed: this.testResults.filter(t => t.result === 'failed').length,
        skipped: this.testResults.filter(t => t.result === 'skipped').length,
        interrupted: this.testResults.filter(t => t.result === 'interrupted').length,
        job_name: process.env.JOB_NAME,
        environment: process.env.ENV,
        reporter_base_url: process.env.REPORTER_BASE_URL,
        client_id: process.env.BBCLIENT_ID,
        bbreport_base_url: process.env.BBREPORT_BASE_URL
      },
      results: this.testResults
    };

    console.log('\n========================================');
    console.log('Better Bytes Reporter - Test Run Summary');
    console.log('========================================');
    console.log(`Total Tests: ${report.metadata.total_tests}`);
    console.log(`Passed: ${report.metadata.passed}`);
    console.log(`Failed: ${report.metadata.failed}`);
    console.log(`Skipped: ${report.metadata.skipped}`);
    console.log(`Interrupted: ${report.metadata.interrupted}`);
    console.log(`Duration: ${report.metadata.duration}ms`);
    console.log('========================================\n');

    if (this.options.outputFile) {
      const outputPath = path.resolve(this.options.outputFile);
      await fs.writeFile(outputPath, JSON.stringify(report, null, 2));
      console.log(`Better Bytes Reporter: Results saved to ${outputPath}`);
    }

    if (this.options.verbose) {
      console.log('Detailed test results:');
      console.log(JSON.stringify(report, null, 2));
    }

    // Send report to webhook if configured
    if (process.env.BBREPORT_WEBHOOK_URL && process.env.BBREPORT_CLIENT_ID) {
      await this.sendToWebhook(report);
    }
  }

  private extractTestInfo(test: TestCase, result: TestResult): TestInfo {
    const caseName = this.getTestName(test);
    const caseId = this.extractCaseId(test);
    const testKey = this.getTestKey(test);
    const retriedNum = this.retryCount.get(testKey) || 0;

    let status: 'pass' | 'failed' | 'skipped' | 'interrupted';
    switch (result.status) {
      case 'passed':
        status = 'pass';
        break;
      case 'failed':
      case 'timedOut':
        status = 'failed';
        break;
      case 'skipped':
        status = 'skipped';
        break;
      case 'interrupted':
        status = 'interrupted';
        break;
      default:
        status = 'failed';
    }

    const testInfo: TestInfo = {
      case_name: caseName,
      case_id: caseId,
      result: status,
      retried_num: retriedNum,
      duration_ms: result.duration
    };

    if (result.errors && result.errors.length > 0 && !process.env.BBREPORT_OMIT_ERROR) {
      testInfo.error = result.errors.map(e => e.message || e.toString()).join('\n');
    }

    return testInfo;
  }

  private getTestName(test: TestCase): string {
    const titlePath = test.titlePath();
    return titlePath.slice(1).join(' > ');
  }

  private getTestKey(test: TestCase): string {
    return `${test.location.file}:${test.location.line}:${test.location.column}`;
  }

  private extractCaseId(test: TestCase): string | null {
    const tags = test.tags;
    if (tags && tags.length > 0) {
      const firstTag = tags[0];
      if (firstTag.startsWith('@')) {
        return firstTag.substring(1);
      }
      return firstTag;
    }
    return null;
  }

  private async sendToWebhook(report: any): Promise<void> {
    try {
      const webhookUrl = process.env.BBREPORT_WEBHOOK_URL!;
      const clientId = process.env.BBREPORT_CLIENT_ID!;
      
      // Create Basic Auth token
      const token = process.env.BBREPORT_CLIENT_TOKEN || Buffer.from(clientId).toString('base64');
      
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${token}`
        },
        body: JSON.stringify(report)
      });
      
      if (!response.ok) {
        throw new Error(`Webhook responded with status ${response.status}: ${response.statusText}`);
      }
      
      console.log('Better Bytes Reporter: Successfully sent report to webhook');
      
      if (this.options.verbose) {
        const responseText = await response.text();
        console.log(`Webhook response: ${responseText}`);
      }
    } catch (error) {
      console.error('Better Bytes Reporter: Failed to send report to webhook:', error);
    }
  }

  private async moveTestReport(test: TestCase, result: TestResult): Promise<string | undefined> {
    try {
      const wwwPath = process.env.BBREPORT_WWW_PATH!;
      
      // Find ZIP attachment in test results
      let reportPath: string | undefined;
      for (const attachment of result.attachments) {
        if (attachment.contentType === 'application/zip' && attachment.path) {
          reportPath = attachment.path;
          break;
        }
      }
      
      if (!reportPath) {
        return undefined;
      }
      
      // Check if source file exists
      try {
        await fs.access(reportPath);
      } catch {
        console.log(`Better Bytes Reporter: Report file not found at ${reportPath}`);
        return undefined;
      }
      
      // Generate unique filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').split('Z')[0];
      const sanitizedTestName = test.title.replace(/[^a-zA-Z0-9-_]/g, '_').substring(0, 100);
      const filename = `${timestamp}_${sanitizedTestName}.zip`;
      
      const destinationPath = path.join(wwwPath, filename);
      
      // Create destination directory if it doesn't exist
      await fs.mkdir(wwwPath, { recursive: true });
      
      // Copy report file to destination
      await fs.copyFile(reportPath, destinationPath);
      
      if (this.options.verbose) {
        console.log(`Better Bytes Reporter: Test report moved to ${destinationPath}`);
      }
      
      return filename;
    } catch (error) {
      console.error('Better Bytes Reporter: Failed to move test report:', error);
      return undefined;
    }
  }
}

export default BetterBytesReporter;