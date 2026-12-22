import { NextResponse } from 'next/server';
import {
  matchProductToCategory,
  parseCategoryLevels,
  enrichProductWithCategory,
  enrichProductWithDetailedType,
  createCategoryMap,
  getCategoryPath,
  getCategoryHandlePath
} from '../../../lib/categoryMatcher.js';
import { 
  detectProductSubType,
  getProductTypesForCategory
} from '../../../lib/productTypeDetection.js';
import { CATS } from '../../../lib/process.js';

export const runtime = 'nodejs';

/**
 * POST /api/category-match
 * 
 * Request body:
 * {
 *   "products": [
 *     { "name": "Mobile Phone", ... },
 *     { "name": "Air Conditioner", ... }
 *   ],
 *   "existingCategories": [ { "Category Id": 11639, ... }, ... ]
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "results": [
 *     {
 *       "product": { "name": "Mobile Phone", ... },
 *       "match": {
 *         "categoryKey": "mobiles",
 *         "categoryName": "Mobiles",
 *         "categoryIds": [11639, 11642, 11646],
 *         "levels": [
 *           { "id": 11639, "title": "Electronics", "handle": "electronics" },
 *           { "id": 11642, "title": "Phones", "handle": "electronics/smart-phones" },
 *           { "id": 11646, "title": "Smart Phones", "handle": "electronics/smart-phones/smart-phones" }
 *         ],
 *         "path": "Electronics > Phones > Smart Phones",
 *         "handlePath": "electronics/smart-phones/smart-phones",
 *         "status": "NEEDS_CREATION" | "EXISTS" | "NO_MATCH"
 *       }
 *     }
 *   ]
 * }
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { products = [], existingCategories = [] } = body;

    if (!products || !Array.isArray(products)) {
      return NextResponse.json(
        { success: false, error: 'Products must be an array' },
        { status: 400 }
      );
    }

    const categoriesMap = createCategoryMap(existingCategories);
    const results = [];

    for (const product of products) {
      // Use enhanced enrichment with product type detection
      const enriched = enrichProductWithDetailedType(product, existingCategories, categoriesMap);

      const result = {
        product: {
          name: product.name || product['Product Name'] || 'Unknown',
          ...product
        },
        match: enriched.matchedCategory === null ? null : {
          categoryKey: enriched.matchedCategory?.key,
          categoryName: enriched.matchedCategory?.name,
          categoryIcon: enriched.matchedCategory?.icon,
          productType: enriched.matchedCategory?.productType,
          categoryIds: enriched.categoryLevels.map(l => l.id),
          levels: enriched.categoryLevels,
          path: enriched.categoryLevels.length > 0 ?
            enriched.categoryLevels.map(l => l.title).join(' > ') : '',
          handlePath: enriched.categoryLevels.length > 0 ?
            enriched.categoryLevels.map(l => l.handle).join('/') : '',
          status: enriched.categoryMatch,
          matchScore: enriched.matchScore,
          
          // NEW: Product sub-type information
          productSubType: enriched.productSubType ? {
            type: enriched.productSubType.type,
            name: enriched.productSubType.name,
            icon: enriched.productSubType.icon,
            confidence: (enriched.productSubType.matchScore * 100).toFixed(0) + '%',
            matchedKeyword: enriched.productSubType.matchedKeyword
          } : null,
          
          // NEW: Suggested alternatives in same category
          suggestedAlternatives: enriched.suggestedAlternatives
        }
      };

      results.push(result);
    }

    return NextResponse.json({
      success: true,
      total: results.length,
      matched: results.filter(r => r.match !== null && r.match.status === 'EXISTS').length,
      needsCreation: results.filter(r => r.match !== null && r.match.status === 'NEEDS_CREATION').length,
      noMatch: results.filter(r => r.match === null).length,
      withSubType: results.filter(r => r.match?.productSubType !== null).length,
      results
    });
  } catch (error) {
    console.error('Error in category matching:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

/**
 * GET /api/category-match?product=mobile%20phone
 * Quick single product match
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const productName = searchParams.get('product');

    if (!productName) {
      return NextResponse.json(
        { success: false, error: 'Product name is required' },
        { status: 400 }
      );
    }

    const match = matchProductToCategory(productName);
    
    // Also detect product sub-type
    const subType = detectProductSubType(productName);

    if (!match) {
      return NextResponse.json({
        success: true,
        found: false,
        productName,
        message: 'No matching category found',
        detectedSubType: subType ? {
          type: subType.type,
          name: subType.subType,
          icon: subType.icon,
          category: subType.category,
          confidence: (subType.matchScore * 100).toFixed(0) + '%'
        } : null,
        suggestions: Object.entries(CATS).map(([key, config]) => ({
          key,
          name: config.name,
          icon: config.icon
        }))
      });
    }

    const { config, key, score } = match;
    const categoryIds = parseCategoryLevels(config.cat);
    
    // Get available sub-types for this category
    const availableSubTypes = getProductTypesForCategory(key);

    return NextResponse.json({
      success: true,
      found: true,
      productName,
      match: {
        categoryKey: key,
        categoryName: config.name,
        categoryIcon: config.icon,
        productType: config.ptype,
        categoryIds,
        matchScore: score,
        required: config.required,
        optional: config.optional,
        options: config.options,
        
        // NEW: Sub-type information
        detectedSubType: subType && subType.category === key ? {
          type: subType.type,
          name: subType.subType,
          icon: subType.icon,
          confidence: (subType.matchScore * 100).toFixed(0) + '%',
          matchedKeyword: subType.matchedKeyword
        } : null,
        
        // NEW: Available sub-types in this category
        availableSubTypes: availableSubTypes.slice(0, 5).map(t => ({
          type: t.type,
          name: t.subType,
          icon: t.icon,
          keywords: t.keywords.slice(0, 3)
        }))
      }
    });
  } catch (error) {
    console.error('Error in category matching:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
