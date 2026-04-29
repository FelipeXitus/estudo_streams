import { createReadStream, createWriteStream, read } from "fs";
import { createInterface } from "readline";
import { pipeline, Transform } from "stream";

const filename = 'largeFile.csv';

function readLargeFile(){
    const readStream = createReadStream(filename, {encoding: 'utf8'});

    readStream.on('data', (chunk) => {
        console.log('Received chunk: ', chunk);
    });
}

function transformScvLine(line: string) {
    const parts = line.split(',');
    if (parts.length === 3) {
        parts[0] = parts[0].trim().toUpperCase();
        const alterationDate = new Date().toISOString();
        return [...parts, alterationDate].join(',');
    }
    return line +"\n";

}

async function processCsvFile(inputFilePath: string, outputFilePath: string) {
    try {
        const readStream = createReadStream(inputFilePath, { encoding: 'utf8' });
        const writeStream = createWriteStream(outputFilePath, { encoding: 'utf8' });
        const lineReader = createInterface({ input: readStream });

        const trasnformStream = new Transform({
            objectMode: true,
            transform(chunk: string, encoding, callback) {
                callback(null, transformScvLine(chunk));
                console.log('Transformed chunk: ', chunk);
            }
        });
        
        pipeline(lineReader, trasnformStream, writeStream, (err) => {
            if (err) {
                console.error('Pipeline failed:', err);
            } else {
                console.log('Pipeline succeeded.');
            }
        });

    } catch (error) {
        console.error('Erro ao processar o arquivo CSV:', error);
    }
}

//readLargeFile();
processCsvFile('largeFile.csv', 'outputFile.csv');