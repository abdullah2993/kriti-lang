const { evaluateKriti } = require('../eval');
const { tokenizeKriti } = require('../lexer');
const { parseKriti } = require('../parser');
const fs = require('fs');
const path = require('path');

// Read source data
const sourceData = JSON.parse(fs.readFileSync(path.join(__dirname, 'source.json'), 'utf8'));

// Get all example files
const examplesDir = path.join(__dirname, 'examples');
const goldenDir = path.join(__dirname, 'golden');

const exampleFiles = fs.readdirSync(examplesDir)
  .filter(file => file.endsWith('.kriti'))
  .sort((a, b) => {
    const numA = parseInt(a.match(/\d+/)?.[0] || '0');
    const numB = parseInt(b.match(/\d+/)?.[0] || '0');
    return numA - numB;
  });

describe('Kriti Golden Tests', () => {
  exampleFiles.forEach(exampleFile => {
    const exampleName = path.basename(exampleFile, '.kriti');
    const goldenFile = `${exampleName}.json`;
    
    test(`${exampleName}`, () => {
      // Read the Kriti template
      const templatePath = path.join(examplesDir, exampleFile);
      const template = fs.readFileSync(templatePath, 'utf8');
      
      // Read expected result
      const goldenPath = path.join(goldenDir, goldenFile);
      expect(fs.existsSync(goldenPath)).toBe(true);
      
      const expectedResult = JSON.parse(fs.readFileSync(goldenPath, 'utf8'));
      
      // Parse and evaluate the template
      const tokens = tokenizeKriti(template);
      const ast = parseKriti(tokens);
      const actualResult = evaluateKriti(ast, { $: sourceData });
      
      // Compare results
      expect(actualResult).toEqual(expectedResult);
    });
  });
});
