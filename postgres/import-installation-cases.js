function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

export async function importInstallationCases(query, rows) {
  if (!Array.isArray(rows)) {
    throw new Error('사례 이전 자료는 배열이어야 합니다.');
  }
  const result = rowsOf(await query(
    'select private.import_installation_cases($1::jsonb) as result',
    [JSON.stringify(rows)],
  ));
  return result[0]?.result || { inserted: 0, skipped: 0, total: 0 };
}
