import test from 'node:test';
import assert from 'node:assert/strict';
import MiniSearch from 'minisearch';
import {
  normalizeSearchTerm,
  processSearchTerm,
  technicalTokenize,
} from './search-tokenizer.util.ts';

test('normalizeSearchTerm folds Spanish accents and lowercases', () => {
  assert.equal(normalizeSearchTerm('Autenticación'), 'autenticacion');
  assert.equal(normalizeSearchTerm('Sincronización'), 'sincronizacion');
});

test('technicalTokenize preserves full identifiers and splits camelCase/PascalCase/snake_case/kebab-case/paths', () => {
  const camel = technicalTokenize('getCurrentNavigation HttpErrorResponse');
  assert.ok(camel.includes('getcurrentnavigation'));
  assert.ok(camel.includes('current'));
  assert.ok(camel.includes('navigation'));
  assert.ok(camel.includes('httperrorresponse'));
  assert.ok(camel.includes('error'));

  const pathAndFiles = technicalTokenize('/api/health environment.ts API-Gateway-Execution-Logs snake_case 426');
  assert.ok(pathAndFiles.includes('/api/health'));
  assert.ok(pathAndFiles.includes('health'));
  assert.ok(pathAndFiles.includes('environment.ts'));
  assert.ok(pathAndFiles.includes('api-gateway-execution-logs'));
  assert.ok(pathAndFiles.includes('gateway'));
  assert.ok(pathAndFiles.includes('snake_case'));
  assert.ok(pathAndFiles.includes('snake'));
  assert.ok(pathAndFiles.includes('426'));
});

test('MiniSearch with technicalTokenize satisfies all 12 technical retrieval cases and JSON persistence', () => {
  const docs = [
    { id: '1', title: 'Autenticación y Sincronización', markdown: 'Flujo de authorization code y sincronización local-first.' },
    { id: '2', title: 'Angular Router', markdown: 'Uso de getCurrentNavigation() y manejo de HttpErrorResponse 426.' },
    { id: '3', title: 'Infraestructura API', markdown: 'Endpoint /api/health, logs API-Gateway-Execution-Logs y environment.ts.' },
    { id: '4', title: 'Guía CLI', markdown: 'Ejecutar npm install y convenciones snake_case en SQL.' },
  ];

  const options = {
    fields: ['title', 'markdown'],
    storeFields: ['title'],
    tokenize: technicalTokenize,
    processTerm: processSearchTerm,
    searchOptions: { boost: { title: 5, markdown: 1 }, prefix: true, fuzzy: 0.2, combineWith: 'AND' },
  };

  const idx = new MiniSearch(options);
  idx.addAll(docs);

  const cases = [
    ['autenticacion', '1'],
    ['sincronizacon', '1'],
    ['getCurrentNavigation', '2'],
    ['current navigation', '2'],
    ['HttpErrorResponse', '2'],
    ['/api/health', '3'],
    ['API-Gateway-Execution-Logs', '3'],
    ['426', '2'],
    ['authorization code', '1'],
    ['npm install', '4'],
    ['environment.ts', '3'],
    ['snake_case', '4'],
  ];

  for (const [query, expectedId] of cases) {
    const hits = idx.search(query, { fuzzy: 0.2, prefix: true });
    assert.ok(hits.some((h) => h.id === expectedId), `Expected "${query}" to match doc ${expectedId}`);
  }

  // Verify JSON serialization round-trip (derived index persistence)
  const serialized = JSON.stringify(idx);
  const restored = MiniSearch.loadJSON(serialized, options);
  assert.equal(restored.documentCount, 4);
  assert.equal(restored.search('HttpErrorResponse')[0]?.id, '2');
});
