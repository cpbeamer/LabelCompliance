import PDFDocument from 'pdfkit';
import fs from 'fs/promises';
import path from 'path';
import { formatIngredientList, generateAllergenStatement, formatNetQuantity } from '@label-compliance/shared';
import { calculatePercentDV } from '@label-compliance/shared';

interface LabelGenerationOptions {
  recipe: any;
  nutritionPanel: any;
  productName: string;
  brandName: string;
  netQuantity: string;
  distributorInfo: {
    name: string;
    address: string;
    phone?: string;
    email?: string;
  };
}

interface LabelGenerationResult {
  ingredientList: string;
  allergenStatement: string;
  nutritionFactsUrl: string;
  labelPdfUrl: string;
  labelSvgUrl: string;
}

export async function generateLabel(options: LabelGenerationOptions): Promise<LabelGenerationResult> {
  const { recipe, nutritionPanel, productName, brandName, netQuantity, distributorInfo } = options;

  // Generate ingredient list
  const ingredients = recipe.ingredients.map((ri: any) => ({
    name: ri.ingredient.name,
    percentage: ri.percentage,
  }));
  const ingredientList = formatIngredientList(ingredients);

  // Generate allergen statement
  const allergens = recipe.ingredients
    .filter((ri: any) => ri.ingredient.isAllergen)
    .map((ri: any) => ri.ingredient.allergenType)
    .filter((a: string) => a);
  const allergenStatement = generateAllergenStatement([...new Set(allergens)]);

  // Generate file paths
  const timestamp = Date.now();
  const baseDir = process.env.GENERATED_DIR || './generated';
  await fs.mkdir(baseDir, { recursive: true });

  const nutritionFactsPath = path.join(baseDir, `nutrition-${timestamp}.svg`);
  const labelPdfPath = path.join(baseDir, `label-${timestamp}.pdf`);
  const labelSvgPath = path.join(baseDir, `label-${timestamp}.svg`);

  // Generate Nutrition Facts SVG
  const nutritionFactsSvg = generateNutritionFactsSVG(nutritionPanel);
  await fs.writeFile(nutritionFactsPath, nutritionFactsSvg);

  // Generate complete label PDF
  await generateLabelPDF({
    filePath: labelPdfPath,
    productName,
    brandName,
    netQuantity,
    ingredientList,
    allergenStatement,
    distributorInfo,
    nutritionPanel,
  });

  // Generate label SVG (simplified version)
  const labelSvg = generateLabelSVG({
    productName,
    brandName,
    netQuantity,
    ingredientList,
    allergenStatement,
    distributorInfo,
  });
  await fs.writeFile(labelSvgPath, labelSvg);

  return {
    ingredientList,
    allergenStatement,
    nutritionFactsUrl: `/generated/${path.basename(nutritionFactsPath)}`,
    labelPdfUrl: `/generated/${path.basename(labelPdfPath)}`,
    labelSvgUrl: `/generated/${path.basename(labelSvgPath)}`,
  };
}

function generateNutritionFactsSVG(panel: any): string {
  const width = 252;
  const height = 500;
  
  const nutrients = [
    { name: 'Total Fat', value: panel.totalFat, unit: 'g', dv: calculatePercentDV(panel.totalFat, 'totalFat') },
    { name: 'Saturated Fat', value: panel.saturatedFat, unit: 'g', dv: calculatePercentDV(panel.saturatedFat, 'saturatedFat'), indent: true },
    { name: 'Trans Fat', value: panel.transFat, unit: 'g', indent: true },
    { name: 'Cholesterol', value: panel.cholesterol, unit: 'mg', dv: calculatePercentDV(panel.cholesterol, 'cholesterol') },
    { name: 'Sodium', value: panel.sodium, unit: 'mg', dv: calculatePercentDV(panel.sodium, 'sodium') },
    { name: 'Total Carbohydrate', value: panel.totalCarbs, unit: 'g', dv: calculatePercentDV(panel.totalCarbs, 'totalCarbs') },
    { name: 'Dietary Fiber', value: panel.dietaryFiber, unit: 'g', dv: calculatePercentDV(panel.dietaryFiber, 'dietaryFiber'), indent: true },
    { name: 'Total Sugars', value: panel.totalSugars, unit: 'g', indent: true },
    { name: 'Added Sugars', value: panel.addedSugars, unit: 'g', dv: calculatePercentDV(panel.addedSugars, 'addedSugars'), indent: true, subIndent: true },
    { name: 'Protein', value: panel.protein, unit: 'g', dv: calculatePercentDV(panel.protein, 'protein') },
  ];

  let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${width}" height="${height}" fill="white" stroke="black" stroke-width="3"/>
  
  <!-- Title -->
  <text x="10" y="30" font-family="Arial" font-size="28" font-weight="bold">Nutrition Facts</text>
  
  <!-- Servings -->
  <text x="10" y="55" font-family="Arial" font-size="10">${panel.servingsPerContainer} servings per container</text>
  <text x="10" y="75" font-family="Arial" font-size="14" font-weight="bold">Serving size</text>
  <text x="200" y="75" font-family="Arial" font-size="14" font-weight="bold" text-anchor="end">${panel.servingSize}${panel.servingUnit}</text>
  
  <line x1="10" y1="85" x2="242" y2="85" stroke="black" stroke-width="8"/>
  
  <!-- Calories -->
  <text x="10" y="110" font-family="Arial" font-size="12" font-weight="bold">Amount per serving</text>
  <text x="10" y="135" font-family="Arial" font-size="24" font-weight="bold">Calories</text>
  <text x="242" y="135" font-family="Arial" font-size="24" font-weight="bold" text-anchor="end">${panel.calories}</text>
  
  <line x1="10" y1="145" x2="242" y2="145" stroke="black" stroke-width="4"/>
  
  <!-- % Daily Value header -->
  <text x="242" y="160" font-family="Arial" font-size="10" font-weight="bold" text-anchor="end">% Daily Value*</text>
  
  <line x1="10" y1="170" x2="242" y2="170" stroke="black" stroke-width="1"/>`;

  let yPos = 190;
  
  for (const nutrient of nutrients) {
    const xPos = nutrient.indent ? 20 : (nutrient.subIndent ? 30 : 10);
    
    svg += `
  <text x="${xPos}" y="${yPos}" font-family="Arial" font-size="11">
    <tspan font-weight="${nutrient.indent || nutrient.subIndent ? 'normal' : 'bold'}">${nutrient.name}</tspan>
    <tspan> ${nutrient.value}${nutrient.unit}</tspan>
  </text>`;
    
    if (nutrient.dv !== undefined) {
      svg += `
  <text x="242" y="${yPos}" font-family="Arial" font-size="11" font-weight="bold" text-anchor="end">${nutrient.dv}%</text>`;
    }
    
    yPos += 20;
    svg += `
  <line x1="10" y1="${yPos - 10}" x2="242" y2="${yPos - 10}" stroke="black" stroke-width="1"/>`;
  }

  // Footer
  svg += `
  <text x="10" y="${yPos + 10}" font-family="Arial" font-size="8">* The % Daily Value (DV) tells you how much a nutrient in a</text>
  <text x="10" y="${yPos + 20}" font-family="Arial" font-size="8">serving of food contributes to a daily diet. 2,000 calories</text>
  <text x="10" y="${yPos + 30}" font-family="Arial" font-size="8">a day is used for general nutrition advice.</text>
</svg>`;

  return svg;
}

function generateLabelSVG(options: any): string {
  const width = 400;
  const height = 600;
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${width}" height="${height}" fill="white" stroke="black" stroke-width="2"/>
  
  <!-- Brand and Product Name -->
  <text x="200" y="50" font-family="Arial" font-size="24" font-weight="bold" text-anchor="middle">${options.brandName}</text>
  <text x="200" y="80" font-family="Arial" font-size="18" text-anchor="middle">${options.productName}</text>
  
  <!-- Net Quantity -->
  <text x="200" y="120" font-family="Arial" font-size="16" font-weight="bold" text-anchor="middle">${options.netQuantity}</text>
  
  <!-- Ingredients -->
  <text x="20" y="200" font-family="Arial" font-size="12" font-weight="bold">INGREDIENTS:</text>
  <foreignObject x="20" y="210" width="360" height="100">
    <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: Arial; font-size: 10px; line-height: 1.4;">
      ${options.ingredientList}
    </div>
  </foreignObject>
  
  <!-- Allergen Statement -->
  ${options.allergenStatement ? `
  <text x="20" y="330" font-family="Arial" font-size="11" font-weight="bold">${options.allergenStatement}</text>
  ` : ''}
  
  <!-- Distributor Info -->
  <text x="20" y="520" font-family="Arial" font-size="10">Distributed by:</text>
  <text x="20" y="535" font-family="Arial" font-size="10">${options.distributorInfo.name}</text>
  <text x="20" y="550" font-family="Arial" font-size="10">${options.distributorInfo.address}</text>
  ${options.distributorInfo.phone ? `<text x="20" y="565" font-family="Arial" font-size="10">${options.distributorInfo.phone}</text>` : ''}
</svg>`;
}

async function generateLabelPDF(options: any): Promise<void> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 50 });
    const stream = doc.pipe(fs.createWriteStream(options.filePath));

    // Header
    doc.fontSize(24).font('Helvetica-Bold').text(options.brandName, { align: 'center' });
    doc.fontSize(18).font('Helvetica').text(options.productName, { align: 'center' });
    doc.moveDown();

    // Net Quantity
    doc.fontSize(16).font('Helvetica-Bold').text(options.netQuantity, { align: 'center' });
    doc.moveDown(2);

    // Ingredients
    doc.fontSize(12).font('Helvetica-Bold').text('INGREDIENTS: ', { continued: true });
    doc.fontSize(10).font('Helvetica').text(options.ingredientList);
    doc.moveDown();

    // Allergen Statement
    if (options.allergenStatement) {
      doc.fontSize(11).font('Helvetica-Bold').text(options.allergenStatement);
      doc.moveDown();
    }

    // Nutrition Facts Panel (simplified)
    doc.addPage();
    doc.fontSize(20).font('Helvetica-Bold').text('Nutrition Facts');
    doc.fontSize(10).font('Helvetica').text(`${options.nutritionPanel.servingsPerContainer} servings per container`);
    doc.fontSize(12).font('Helvetica-Bold').text('Serving size', { continued: true });
    doc.text(`  ${options.nutritionPanel.servingSize}${options.nutritionPanel.servingUnit}`, { align: 'right' });
    
    doc.moveDown();
    doc.fontSize(10).text('Amount per serving');
    doc.fontSize(16).font('Helvetica-Bold').text('Calories', { continued: true });
    doc.text(`  ${options.nutritionPanel.calories}`, { align: 'right' });
    
    // Add more nutrition details...
    
    // Footer - Distributor Info
    doc.moveDown(3);
    doc.fontSize(10).font('Helvetica');
    doc.text('Distributed by:');
    doc.text(options.distributorInfo.name);
    doc.text(options.distributorInfo.address);
    if (options.distributorInfo.phone) {
      doc.text(options.distributorInfo.phone);
    }

    doc.end();

    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}