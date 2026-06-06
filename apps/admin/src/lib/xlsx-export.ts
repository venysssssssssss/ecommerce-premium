/**
 * Minimal dependency-free XLSX generator using the Office Open XML format.
 * Produces a valid .xlsx file (ZIP of XML parts, STORE method — no compression).
 */

// ----- ZIP helpers (STORE method, no compression) -----

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function zipLocalFileHeader(
  name: string,
  data: Uint8Array,
): { header: Uint8Array; crc: number } {
  const nameBytes = new TextEncoder().encode(name);
  const crc = crc32(data);

  const header = new Uint8Array(30 + nameBytes.length);
  const view = new DataView(header.buffer);

  let offset = 0;
  view.setUint32(offset, 0x04034b50, true);
  offset += 4; // signature
  view.setUint16(offset, 20, true);
  offset += 2; // version needed
  view.setUint16(offset, 0x0800, true);
  offset += 2; // general purpose (UTF-8)
  view.setUint16(offset, 0, true);
  offset += 2; // compression (0 = store)
  view.setUint16(offset, 0, true);
  offset += 2; // mod time
  view.setUint16(offset, 0, true);
  offset += 2; // mod date
  view.setUint32(offset, crc, true);
  offset += 4;
  view.setUint32(offset, data.byteLength, true);
  offset += 4; // compressed size
  view.setUint32(offset, data.byteLength, true);
  offset += 4; // uncompressed size
  view.setUint16(offset, nameBytes.length, true);
  offset += 2;
  view.setUint16(offset, 0, true);
  offset += 2; // extra field length

  header.set(nameBytes, offset);

  return { header, crc };
}

function zipCentralDirectory(
  name: string,
  crc: number,
  data: Uint8Array,
  localOffset: number,
): Uint8Array {
  const nameBytes = new TextEncoder().encode(name);
  const cd = new Uint8Array(46 + nameBytes.length);
  const view = new DataView(cd.buffer);

  let offset = 0;
  view.setUint32(offset, 0x02014b50, true);
  offset += 4;
  view.setUint16(offset, 20, true);
  offset += 2; // version made by
  view.setUint16(offset, 20, true);
  offset += 2; // version needed
  view.setUint16(offset, 0x0800, true);
  offset += 2; // general purpose (UTF-8)
  view.setUint16(offset, 0, true);
  offset += 2;
  view.setUint16(offset, 0, true);
  offset += 2;
  view.setUint16(offset, 0, true);
  offset += 2;
  view.setUint32(offset, crc, true);
  offset += 4;
  view.setUint32(offset, data.byteLength, true);
  offset += 4;
  view.setUint32(offset, data.byteLength, true);
  offset += 4;
  view.setUint16(offset, nameBytes.length, true);
  offset += 2;
  view.setUint16(offset, 0, true);
  offset += 2;
  view.setUint16(offset, 0, true);
  offset += 2;
  view.setUint16(offset, 0, true);
  offset += 2;
  view.setUint32(offset, 0, true);
  offset += 4; // external attributes
  view.setUint32(offset, localOffset, true);
  offset += 4;

  cd.set(nameBytes, offset);
  return cd;
}

function zipEndOfCentralDirectory(
  entryCount: number,
  cdSize: number,
  cdOffset: number,
): Uint8Array {
  const eocd = new Uint8Array(22);
  const view = new DataView(eocd.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(4, 0, true); // disk
  view.setUint16(6, 0, true); // disk with cd
  view.setUint16(8, entryCount, true);
  view.setUint16(10, entryCount, true);
  view.setUint32(12, cdSize, true);
  view.setUint32(16, cdOffset, true);
  view.setUint16(20, 0, true); // comment length
  return eocd;
}

// ----- XLSX XML parts -----

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function xlsxContentTypes(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;
}

function xlsxRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
}

function xlsxWorkbookRels(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
}

function xlsxWorkbook(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Dados" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;
}

function xlsxStyles(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/><color rgb="FF00875C"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`;
}

function colLetter(n: number): string {
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

function xlsxSharedStrings(values: string[]): string {
  const items = values
    .map((v) => `<si><t xml:space="preserve">${escapeXml(String(v ?? ''))}</t></si>`)
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${values.length}" uniqueCount="${values.length}">
  ${items}
</sst>`;
}

function xlsxSheet(headers: string[], rows: Record<string, unknown>[]): { xml: string; shared: string[] } {
  const shared: string[] = [...headers];
  const rowXmls: string[] = [];

  // Header row
  const headerCells = headers
    .map((h, ci) => `<c r="${colLetter(ci)}1" t="s" s="1"><v>${ci}</v></c>`)
    .join('');
  rowXmls.push(`<row r="1">${headerCells}</row>`);

  // Data rows
  for (let ri = 0; ri < rows.length; ri++) {
    const row = rows[ri];
    const cells = headers.map((h, ci) => {
      const val = row[h];
      if (val == null || val === '') {
        return `<c r="${colLetter(ci)}${ri + 2}" t="s"><v>0</v></c>`;
      }
      // Check if it's a shared string we need to index
      const strVal = String(val);
      let si = shared.indexOf(strVal);
      if (si === -1) {
        si = shared.length;
        shared.push(strVal);
      }
      return `<c r="${colLetter(ci)}${ri + 2}" t="s"><v>${si}</v></c>`;
    });
    rowXmls.push(`<row r="${ri + 2}">${cells.join('')}</row>`);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXmls.join('')}</sheetData>
</worksheet>`;

  return { xml, shared };
}

// ----- Public API -----

export interface XlsxExportData {
  headers: string[];
  rows: Record<string, unknown>[];
}

/**
 * Generate and download a valid .xlsx file.
 */
export function downloadXlsx(data: XlsxExportData, filename: string): void {
  const { headers, rows } = data;

  const sheet = xlsxSheet(headers, rows);
  const sharedStrings = xlsxSharedStrings(sheet.shared);

  const parts: Array<{ name: string; content: string }> = [
    { name: '[Content_Types].xml', content: xlsxContentTypes() },
    { name: '_rels/.rels', content: xlsxRels() },
    { name: 'xl/workbook.xml', content: xlsxWorkbook() },
    { name: 'xl/_rels/workbook.xml.rels', content: xlsxWorkbookRels() },
    { name: 'xl/worksheets/sheet1.xml', content: sheet.xml },
    { name: 'xl/sharedStrings.xml', content: sharedStrings },
    { name: 'xl/styles.xml', content: xlsxStyles() },
  ];

  // Build ZIP
  const bytesPerPart: Uint8Array[] = [];
  const cdEntries: Uint8Array[] = [];
  const nameToInfo: Array<{ name: string; crc: number; data: Uint8Array }> = [];
  let totalLocalOffset = 0;

  for (const part of parts) {
    const data = new TextEncoder().encode(part.content);
    const { header, crc } = zipLocalFileHeader(part.name, data);
    bytesPerPart.push(header);
    bytesPerPart.push(data);
    nameToInfo.push({ name: part.name, crc, data });
    totalLocalOffset += header.byteLength + data.byteLength;
  }

  let localOffset = 0;
  for (const info of nameToInfo) {
    const { header } = zipLocalFileHeader(info.name, info.data);
    cdEntries.push(
      zipCentralDirectory(info.name, info.crc, info.data, localOffset),
    );
    localOffset += header.byteLength + info.data.byteLength;
  }

  const cdBlob = new Blob(cdEntries as BlobPart[]);
  cdBlob.arrayBuffer().then((cdBuf) => {
    const cdBytes = new Uint8Array(cdBuf as ArrayBuffer);
    const eocd = zipEndOfCentralDirectory(
      parts.length,
      cdBytes.byteLength,
      localOffset,
    );

    const zipBlob = new Blob([...bytesPerPart, cdBytes, eocd] as BlobPart[], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  });
}
