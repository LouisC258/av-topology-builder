import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { generateOmManualDocxBlob, generateTenderSpecDocxBlob } from './docxExporter';
import { generateWorkbookXlsxBlob } from './xlsxExporter';
import {
  generateRackSvgString,
  generateSchematicPdfBlob,
  generateSchematicSvgString,
} from './vectorExporter';
import { generateSwitchCli, getScopeRooms } from '../engine/specEngine';
import type { AVProject, CatalogItem, TenderDocMode } from '../types/av';

export async function exportFullTenderPackZip(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all',
  cliVendor: 'netgear' | 'cisco'
): Promise<void> {
  const zip = new JSZip();
  const safeDwg = (project.metadata.dwg || 'AV-TENDER').replace(/[^a-zA-Z0-9_-]/g, '_');
  const modeTag =
    mode === 'clean_tender' ? 'CLEAN_TENDER' : mode === 'pm_draft' ? 'PM_DRAFT' : 'AS_BUILT';
  const rooms = getScopeRooms(project, scope);

  // 1. Word Tender Spec (.docx)
  const specBlob = await generateTenderSpecDocxBlob(project, catalog, mode, scope);
  zip.file(`01_${safeDwg}_Tender_Technical_Spec_${modeTag}.docx`, specBlob);

  // 2. Word O&M Manual (.docx)
  const omBlob = await generateOmManualDocxBlob(project, catalog, mode, scope);
  zip.file(`02_${safeDwg}_User_Guide_OM_Manual.docx`, omBlob);

  // 3. Formula-Linked Excel Workbook (.xlsx)
  const xlsxBlob = await generateWorkbookXlsxBlob(project, catalog, mode, scope);
  zip.file(`03_${safeDwg}_Budget_Inventory_Cable_IP_HKD.xlsx`, xlsxBlob);

  // 4. Crisp A3 Landscape PDF Schematics (CJK-safe + Vector)
  const pdfBlob = await generateSchematicPdfBlob(project, rooms, catalog, mode);
  zip.file(`04_${safeDwg}_AV_Schematics_A3_${modeTag}.pdf`, pdfBlob);

  // 5. Individual Vector SVG Schematics, ALL Populated Rack Elevations & Switch CLI per room
  const svgFolder = zip.folder('05_Vector_Schematics_SVG');
  const rackFolder = zip.folder('06_Vector_Rack_Elevations_SVG');
  const cliFolder = zip.folder('07_Switch_CLI_Scripts');

  rooms.forEach((room) => {
    const rCode = (room.code || room.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    svgFolder?.file(
      `${safeDwg}_${rCode}_Schematic.svg`,
      generateSchematicSvgString(project, room, catalog, mode)
    );

    // Export EVERY rack that has mounted units (RACK_1, RACK_2, RACK_3, etc.)
    const populatedRacks = Array.from(
      new Set(
        room.nodes
          .filter((n) => n.ru > 0 && n.rackId && n.rackId !== 'UNMOUNTED')
          .map((n) => n.rackId)
      )
    );
    if (populatedRacks.length === 0) populatedRacks.push('RACK_1');

    populatedRacks.forEach((rackId) => {
      rackFolder?.file(
        `${safeDwg}_${rCode}_${rackId}.svg`,
        generateRackSvgString(project, room, rackId, catalog, mode === 'clean_tender')
      );
    });

    cliFolder?.file(
      `${safeDwg}_${rCode}_${cliVendor}_CLI.txt`,
      generateSwitchCli(project, room, cliVendor)
    );
  });

  // 6. Native Project Backup JSON
  zip.file(
    `08_${safeDwg}_Project_Source.avproj.json`,
    JSON.stringify(project, null, 2)
  );

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  saveAs(zipBlob, `${safeDwg}_Tender_Pack_${modeTag}_${project.metadata.date}.zip`);
}
