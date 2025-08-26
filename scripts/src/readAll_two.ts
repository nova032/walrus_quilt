import 'dotenv/config'; 
import getExecStuff from '../utils/execStuff';
import { resolve, join } from 'path';
import { mkdirSync, writeFileSync } from 'fs';

async function readAll() {
    const { walrusClient } = getExecStuff();
    const blobId = process.argv[2]; 
    const outDirArg = process.argv[3]; 

    if (!blobId) {
        console.error('Usage: ts-node src/readAll.ts <blobId> [outDir]');
        process.exit(1);
    }

    const outDir = outDirArg ? resolve(outDirArg) : process.cwd(); 
    mkdirSync(outDir, { recursive: true });
   
    console.log(`Fetching files for blob ID: ${blobId}...`);
    
    try {
        const files = await walrusClient.getFiles({ids: [blobId]});

        if (!files.length) {
            console.error('No files found for this blob ID');
            return;
        }

        console.log(`Found ${files.length} file(s)`);

        for (const f of files) {
            try {
                // Get file metadata
                const identifier = await f.getIdentifier();
                const tags = await f.getTags();
                const contentType = tags['content-type'];
                
                console.log(`Processing file: ${identifier || 'unnamed'} (${contentType})`);
                
                // Get file content
                const bytes = await f.bytes();
                
                // Generate filename with proper extension
                let filename = identifier || `file_${blobId.substring(0, 8)}`;
                
                // Add file extension based on content-type if missing
                if (!filename.includes('.')) {
                    const extMap: Record<string, string> = {
                        'image/jpeg': '.jpg',
                        'image/png': '.png',
                        'image/gif': '.gif',
                        'image/webp': '.webp',
                        'image/svg+xml': '.svg',
                        'text/html': '.html',
                        'text/css': '.css',
                        'application/javascript': '.js',
                        'application/json': '.json',
                        'application/pdf': '.pdf',
                        'application/zip': '.zip',
                        'text/plain': '.txt',
                        'text/markdown': '.md'
                    };
                    
                    const ext = extMap[contentType];
                    if (ext) {
                        filename += ext;
                    }
                }
                
                // Ensure filename is safe for filesystem
                filename = filename.replace(/[<>:"/\\|?*]/g, '_');
                
                const dest = join(outDir, filename);
                writeFileSync(dest, Buffer.from(bytes));
                
                console.log(`✓ Downloaded: ${filename} (${bytes.length} bytes)`);
                
            } catch (fileError) {
                console.error(`Error processing file: ${fileError.message}`);
            }
        }
        
        console.log('Download complete!');
        
    } catch (error) {
        console.error('Error fetching files:', error);
        process.exit(1);
    }
}

readAll().catch((e) => {
    console.error('Unhandled error:', e);
    process.exit(1);
});