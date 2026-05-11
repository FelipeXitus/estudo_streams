import { Router, Request, Response } from "express";
import { ensureDirectoryExists, fileExists, uploadDirectory } from "../../utils/helper"
import { createReadStream, createWriteStream } from "fs";
import { readdir } from "fs/promises";
import { pipeline } from "stream";
import path from "path";
import { spawn } from "child_process";

const videoRouter = Router();

videoRouter.post("/upload/:fileName", (req: Request, res: Response) => {
    ensureDirectoryExists(uploadDirectory);

    const fileName = req.params.fileName;

    if (!fileName) return res.status(400).json({ error: "Nome do arquivo não fornecido" });

    const filePath = path.join(uploadDirectory, fileName);
    const writeStream = createWriteStream(filePath);

    req.on("data", chunk => {
    console.log("Chunk recebido:", chunk.length);
    });

    pipeline(req, writeStream, err => {
        if (err) {
            console.error("Falha na pipeline:", err);
            return res.status(500).json({ error: "Erro ao fazer upload do vídeo" });
        }
        res.status(200).json({ message: "Vídeo enviado com sucesso!" });
     });
});

videoRouter.get("/videos", async (req: Request, res: Response) => {
    ensureDirectoryExists(uploadDirectory);

    const files = await readdir(uploadDirectory);
    const videoFiles = files.filter(file => {
        const ext = path.extname(file).toLowerCase();
        return ['.mp4', '.avi', '.mkv', '.mov'].includes(ext);
    });

    const videos = videoFiles.map(file => ({
        url: `http://localhost:3001/video/${file}`,
        titulo: file,
        descricao: `Vídeo ${file}`,
        thumbnail: `http://localhost:3001/uploads/thumbnail.png`,
        transcription: `http://localhost:3001/uploads/transcription/${file.replace('.mp4', '')}.txt`
    }));
    
    console.log(videos);
    res.status(200).json(videos);
});

videoRouter.get("/video/:fileName", (req: Request, res: Response) => {
    const filePath = path.resolve(uploadDirectory, req.params.fileName);
    
    res.writeHead(200, {'Content-Type': 'video/mp4'});

    const ffmpegProcess = spawn('ffmpeg', [
        '-i',
        filePath, 
        "-vcodec", 
        "libx264",
        "-acodec", 
        "aac",
        "-movflags", 
        "frag_keyframe+empty_moov+default_base_moof",
        "-b:v",
        "1500k",
        "-bufsize",
        "1000k",
        '-f',
        'mp4',
        'pipe:1',
    ]);

    ffmpegProcess.stderr.on('data', (data) => {
        console.error(`FFmpeg error: ${data}`);
    });

    ffmpegProcess.stdout.pipe(res);

    ffmpegProcess.on('close', (code) => {
        if (code === 0) return res.end();
        
        console.error(`FFmpeg process exited with code ${code}`);
        
        if (!res.headersSent) return res.status(500).json({ error: "Erro ao processar o vídeo" });

        res.end();
    });

    req.on('close', () => {
        ffmpegProcess.kill('SIGKILL');
    });
});

videoRouter.get("/transcription/:fileName", async (req: Request, res: Response) => {
    const fileName = req.params.fileName;
    const transcriptionFilePath = path.join(uploadDirectory, `${fileName}.txt`);

    await fileExists(transcriptionFilePath);

    res.setHeader('Content-Type', 'text/plain');
    const readStream = createReadStream(transcriptionFilePath, 'utf8');

    readStream.pipe(res);
});


export { videoRouter };