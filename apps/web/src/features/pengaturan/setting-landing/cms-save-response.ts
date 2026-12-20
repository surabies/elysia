export async function assertCmsSaveResponsesSucceeded(
  responses: Response[]
): Promise<void> {
  const results = await Promise.all(
    responses.map(async (response) => ({
      response,
      payload: await response.json().catch(() => null),
    }))
  );
  const failed = results.find(
    ({ response, payload }) => !response.ok || payload?.success !== true
  );

  if (failed) {
    throw new Error(
      failed.payload?.error ||
        `Gagal menyimpan pengaturan (status ${failed.response.status}).`
    );
  }
}
