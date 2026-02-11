#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import path from 'path';
import fs from 'fs-extra';
import { GeminiClient } from '../src/analyzer/gemini';
import { analyzeStructure } from '../src/analyzer/folderStructure';
import { analyzeSolid } from '../src/analyzer/solid';
import { analyzeDry } from '../src/analyzer/dry';
import { generateHtmlReport } from '../src/reporter/htmlGenerator';
import { glob } from 'glob';
import ora from 'ora';
import 'dotenv/config'; // Load env vars

const program = new Command();

program
  .name('code-quality-checker')
  .description('Analyze code quality using Gemini AI')
  .version('1.0.0')
  .option('-k, --key <key>', 'Google Gemini API Key')
  .option('-p, --path <path>', 'Path to analyze', '.')
  .action(async (options) => {
    const spinner = ora('Initializing analysis...').start();
    try {
        const apiKey = options.key || process.env.GEMINI_API_KEY;
        const targetPath = path.resolve(options.path);

        if (!apiKey) {
            spinner.fail(chalk.red('Error: Gemini API Key is required.'));
            console.log(chalk.yellow('Provide it via --key or GEMINI_API_KEY environment variable.'));
            process.exit(1);
        }

        if (!fs.existsSync(targetPath)) {
            spinner.fail(chalk.red(`Error: Path ${targetPath} does not exist.`));
            process.exit(1);
        }

        const geminiClient = new GeminiClient(apiKey);
        spinner.succeed(chalk.blue(`Starting analysis for: ${targetPath}`));

        // 1. Structure Analysis
        spinner.start('Analyzing folder structure...');
        const structureResult = await analyzeStructure(targetPath, geminiClient);
        spinner.succeed(`Folder Structure Score: ${structureResult.score}/100`);

        // Get all files for code analysis
        const allFiles = await glob('**/*.{ts,tsx,js,jsx}', { cwd: targetPath, ignore: ['node_modules/**', '.next/**', 'dist/**', 'coverage/**'], nodir: true, absolute: true });

        // 2. DRY Analysis
        spinner.start('Checking for code duplication (DRY)...');
        const dryResult = await analyzeDry(allFiles, geminiClient);
        spinner.succeed(`DRY Score: ${dryResult.score}/100`);

        // 3. SOLID Analysis
        spinner.start('Analyzing SOLID principles...');
        const solidResult = await analyzeSolid(allFiles, geminiClient);
        spinner.succeed(`SOLID Score: ${solidResult.score}/100`);

        // Calculate Overall Score
        const overallScore = Math.round((structureResult.score + dryResult.score + solidResult.score) / 3);

        // Generate Report
        spinner.start('Generating HTML report...');
        const html = generateHtmlReport({
            structure: structureResult,
            dry: dryResult,
            solid: solidResult,
            overallScore
        });

        const reportPath = path.join(targetPath, 'code-quality-report.html');
        await fs.writeFile(reportPath, html);
        spinner.succeed(chalk.green(`Report generated at: ${reportPath}`));

        console.log(chalk.magenta('\nAnalysis Complete! 🚀'));
        console.log(chalk.cyan(`Overall Quality Score: ${overallScore}/100`));

    } catch (error) {
        spinner.fail(chalk.red('An error occurred during analysis.'));
        console.error(error);
        process.exit(1);
    }
  });

program.parse(process.argv);
