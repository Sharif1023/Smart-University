// Keep each database packet small enough for a default local MySQL installation.
// Upload validation and row authorization belong to the calling workflow.
const chunkSize = 128 * 1024;
const identifier = (value) => {
  if (typeof value !== "string" || !/^[a-z_][a-z0-9_]*$/i.test(value))
    throw Error("Blob storage requires a fixed database identifier.");
  return "`" + value + "`";
};
const target = ({ table, column, key = "id", id }) => ({
  table: identifier(table), column: identifier(column), key: identifier(key), id,
});

// Call inside the same transaction that inserts or authorizes this row.
export async function writeBlob(db, options) {
  if (!Buffer.isBuffer(options.data)) throw Error("Blob data must be a Buffer.");
  const { table, column, key, id } = target(options);
  const [updated] = await db.execute(`UPDATE ${table} SET ${column}=? WHERE ${key}=?`, [Buffer.alloc(0), id]);
  if (!updated.affectedRows) throw Error("Blob storage row is unavailable.");
  for (let start = 0; start < options.data.length; start += chunkSize)
    await db.execute(`UPDATE ${table} SET ${column}=CONCAT(${column},?) WHERE ${key}=?`, [options.data.subarray(start, start + chunkSize), id]);
}

async function readChunks(db, options) {
  const { table, column, key, id } = target(options), chunks = [];
  for (let offset = 1; ; offset += chunkSize) {
    const [[row]] = await db.execute(`SELECT SUBSTRING(${column},?,?) part FROM ${table} WHERE ${key}=?`, [offset, chunkSize, id]);
    if (!row || row.part === null) return null;
    const chunk = Buffer.isBuffer(row.part) ? row.part : Buffer.from(row.part);
    chunks.push(chunk);
    if (chunk.length < chunkSize) return Buffer.concat(chunks);
  }
}

export async function readBlob(db, options) {
  // A pool needs one consistent snapshot for all pieces of a replaceable file.
  if (typeof db.getConnection !== "function") return readChunks(db, options);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const bytes = await readChunks(connection, options);
    await connection.commit();
    return bytes;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
