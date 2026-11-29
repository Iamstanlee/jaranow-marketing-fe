export type Cell = string | number;
export type Sheet = { name: string; header: string[]; rows: Cell[][]; widths?: number[]; textColumns?: number[] };

const CRC_TABLE = Array.from({length: 256}, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
const crc32 = (bytes: Uint8Array) => {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
};

function zip(files: { path: string; text: string }[]): Uint8Array {
    const utf8 = new TextEncoder(), parts: Uint8Array[] = [], central: Uint8Array[] = [];
    let offset = 0;
    for (const file of files) {
        const name = utf8.encode(file.path), data = utf8.encode(file.text), crc = crc32(data);
        const local = new Uint8Array(30 + name.length), head = new DataView(local.buffer);
        // Version 20, no flags, stored (method 0), a fixed DOS date of 1980-01-01.
        head.setUint32(0, 0x04034b50, true);
        head.setUint16(4, 20, true);
        head.setUint16(12, 0x21, true);
        head.setUint32(14, crc, true);
        head.setUint32(18, data.length, true);
        head.setUint32(22, data.length, true);
        head.setUint16(26, name.length, true);
        local.set(name, 30);
        const entry = new Uint8Array(46 + name.length), dir = new DataView(entry.buffer);
        dir.setUint32(0, 0x02014b50, true);
        dir.setUint16(4, 20, true);
        dir.setUint16(6, 20, true);
        dir.setUint16(14, 0x21, true);
        dir.setUint32(16, crc, true);
        dir.setUint32(20, data.length, true);
        dir.setUint32(24, data.length, true);
        dir.setUint16(28, name.length, true);
        dir.setUint32(42, offset, true);
        entry.set(name, 46);
        parts.push(local, data);
        central.push(entry);
        offset += local.length + data.length;
    }
    const size = central.reduce((sum, e) => sum + e.length, 0);
    const end = new Uint8Array(22), tail = new DataView(end.buffer);
    tail.setUint32(0, 0x06054b50, true);
    tail.setUint16(8, files.length, true);
    tail.setUint16(10, files.length, true);
    tail.setUint32(12, size, true);
    tail.setUint32(16, offset, true);
    const out = new Uint8Array(offset + size + end.length);
    let at = 0;
    for (const part of [...parts, ...central, end]) {
        out.set(part, at);
        at += part.length;
    }
    return out;
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const column = (i: number) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

// Style 1 bold header, 2 text (so a NUBAN keeps its leading zero), 3 a whole number.
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ${NS}>` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>';

export function xlsx({name, header, rows, widths = [], textColumns = []}: Sheet): Uint8Array {
    const cell = (value: Cell, ref: string, style: number) => typeof value === 'number'
        ? `<c r="${ref}" s="${style || 3}"><v>${value}</v></c>`
        : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
    const row = (values: Cell[], r: number, head: boolean) => `<row r="${r}">${values.map((v, i) =>
        cell(v, `${column(i)}${r}`, head ? 1 : textColumns.includes(i) ? 2 : 0)).join('')}</row>`;
    const cols = widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${NS}>${cols}<sheetData>` +
        [row(header, 1, true), ...rows.map((r, i) => row(r, i + 2, false))].join('') + '</sheetData></worksheet>';
    // Excel refuses a sheet name over 31 characters or carrying any of []:*?/\
    const title = name.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31);
    return zip([
        {
            path: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
                '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
                '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
                '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
                '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
        },
        {
            path: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`
        },
        {
            path: 'xl/workbook.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${NS} xmlns:r="${REL}">` +
                `<sheets><sheet name="${escape(title)}" sheetId="1" r:id="rId1"/></sheets></workbook>`
        },
        {
            path: 'xl/_rels/workbook.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                `<Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`
        },
        {path: 'xl/styles.xml', text: STYLES},
        {path: 'xl/worksheets/sheet1.xml', text: sheet}
    ]);
}

export function download(bytes: Uint8Array, filename: string) {
    const url = URL.createObjectURL(new Blob([bytes], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const link = Object.assign(document.createElement('a'), {href: url, download: filename});
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}
