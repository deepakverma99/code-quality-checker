#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const chalk_1 = __importDefault(require("chalk"));
const path_1 = __importDefault(require("path"));
const fs_extra_1 = __importDefault(require("fs-extra"));
const gemini_1 = require("../src/analyzer/gemini");
const folderStructure_1 = require("../src/analyzer/folderStructure");
const solid_1 = require("../src/analyzer/solid");
const dry_1 = require("../src/analyzer/dry");
const htmlGenerator_1 = require("../src/reporter/htmlGenerator");
const glob_1 = require("glob");
const ora_1 = __importDefault(require("ora"));
require("dotenv/config"); // Load env vars
const program = new commander_1.Command();
program
    .name('code-quality-checker')
    .description('Analyze code quality using Gemini AI')
    .version('1.0.0')
    .option('-k, --key <key>', 'Google Gemini API Key')
    .option('-p, --path <path>', 'Path to analyze', '.')
    .action(async (options) => {
    const spinner = (0, ora_1.default)('Initializing analysis...').start();
    try {
        const apiKey = options.key || process.env.GEMINI_API_KEY;
        const targetPath = path_1.default.resolve(options.path);
        if (!apiKey) {
            spinner.fail(chalk_1.default.red('Error: Gemini API Key is required.'));
            console.log(chalk_1.default.yellow('Provide it via --key or GEMINI_API_KEY environment variable.'));
            process.exit(1);
        }
        if (!fs_extra_1.default.existsSync(targetPath)) {
            spinner.fail(chalk_1.default.red(`Error: Path ${targetPath} does not exist.`));
            process.exit(1);
        }
        const geminiClient = new gemini_1.GeminiClient(apiKey);
        spinner.succeed(chalk_1.default.blue(`Starting analysis for: ${targetPath}`));
        // 1. Structure Analysis
        spinner.start('Analyzing folder structure...');
        const structureResult = await (0, folderStructure_1.analyzeStructure)(targetPath, geminiClient);
        spinner.succeed(`Folder Structure Score: ${structureResult.score}/100`);
        // Get all files for code analysis
        const allFiles = await (0, glob_1.glob)('**/*.{ts,tsx,js,jsx}', { cwd: targetPath, ignore: ['node_modules/**', '.next/**', 'dist/**', 'coverage/**'], nodir: true, absolute: true });
        // 2. DRY Analysis
        spinner.start('Checking for code duplication (DRY)...');
        const dryResult = await (0, dry_1.analyzeDry)(allFiles, geminiClient);
        spinner.succeed(`DRY Score: ${dryResult.score}/100`);
        // 3. SOLID Analysis
        spinner.start('Analyzing SOLID principles...');
        const solidResult = await (0, solid_1.analyzeSolid)(allFiles, geminiClient);
        spinner.succeed(`SOLID Score: ${solidResult.score}/100`);
        // Calculate Overall Score
        const overallScore = Math.round((structureResult.score + dryResult.score + solidResult.score) / 3);
        // Generate Report
        spinner.start('Generating HTML report...');
        const html = (0, htmlGenerator_1.generateHtmlReport)({
            structure: structureResult,
            dry: dryResult,
            solid: solidResult,
            overallScore
        });
        const reportPath = path_1.default.join(targetPath, 'code-quality-report.html');
        await fs_extra_1.default.writeFile(reportPath, html);
        spinner.succeed(chalk_1.default.green(`Report generated at: ${reportPath}`));
        console.log(chalk_1.default.magenta('\nAnalysis Complete! 🚀'));
        console.log(chalk_1.default.cyan(`Overall Quality Score: ${overallScore}/100`));
    }
    catch (error) {
        spinner.fail(chalk_1.default.red('An error occurred during analysis.'));
        console.error(error);
        process.exit(1);
    }
});
program.parse(process.argv);
