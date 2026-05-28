/**
 * CLI wrapper using yargs.
 */

import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { resolve, basename, dirname } from 'path';
import { readFileSync } from 'fs';
import { generateToFile, parseAndGenerate } from './index.js';
import { validateDocument, formatIssues } from './validate.js';
import { installProcessHandlers } from './cleanup.js';

export function run(argv = process.argv) {
  installProcessHandlers();

  const args = yargs(hideBin(argv))
    .usage('$0 <input>', 'Generate .excalidraw from YAML/JSON definition', (y) => {
      y.positional('input', {
        describe: 'Input YAML or JSON file',
        type: 'string',
      });
    })
    .option('output', {
      alias: 'o',
      describe: 'Output .excalidraw file path',
      type: 'string',
    })
    .option('theme', {
      alias: 't',
      describe: 'Theme preset',
      choices: ['light', 'dark', 'blueprint'],
      default: 'light',
    })
    .option('direction', {
      describe: 'Override layout direction',
      choices: ['TB', 'BT', 'LR', 'RL'],
    })
    .option('format', {
      alias: 'f',
      describe: 'Output format',
      choices: ['excalidraw', 'excalidraw-md'],
      default: 'excalidraw',
    })
    .option('timeout', {
      describe: 'Build timeout in milliseconds (0 = no limit)',
      type: 'number',
      default: 30000,
    })
    .option('lint', {
      describe: 'Validate output and print issues (generate + check)',
      type: 'boolean',
      default: false,
    })
    .option('lint-only', {
      describe: 'Validate an existing .excalidraw file without generating',
      type: 'boolean',
      default: false,
    })
    .help()
    .alias('h', 'help')
    .parseSync();

  const inputPath = resolve(args.input);

  // Lint-only mode: validate an existing .excalidraw file
  if (args.lintOnly) {
    try {
      const content = readFileSync(inputPath, 'utf-8');
      const doc = JSON.parse(content);
      const issues = validateDocument(doc);
      console.log(formatIssues(issues));
      const errors = issues.filter(i => i.severity === 'error');
      process.exit(errors.length > 0 ? 1 : 0);
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
    return;
  }

  // Normal generation
  const isMdFormat = args.format === 'excalidraw-md';
  const defaultExt = isMdFormat ? '.excalidraw.md' : '.excalidraw';
  const outputPath = args.output
    ? resolve(args.output)
    : resolve(dirname(inputPath), basename(inputPath).replace(/\.(ya?ml|json)$/i, '') + defaultExt);

  const options = {};
  if (args.theme) options.theme = args.theme;
  if (args.direction) options.direction = args.direction;
  if (args.format) options.format = args.format;
  if (args.timeout != null) options.timeout = args.timeout;

  try {
    const finalPath = generateToFile(inputPath, outputPath, options);
    console.log(`Generated: ${finalPath}`);

    // Run validation if --lint flag is set
    if (args.lint) {
      const doc = parseAndGenerate(inputPath, options);
      const issues = validateDocument(doc);
      console.log(formatIssues(issues));
      const errors = issues.filter(i => i.severity === 'error');
      if (errors.length > 0) process.exit(1);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
