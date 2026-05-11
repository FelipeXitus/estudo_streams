import fs from 'fs';
import { AudioConfig, AudioInputStream, CancellationReason, ResultReason, SpeechConfig, SpeechRecognizer } from 'microsoft-cognitiveservices-speech-sdk';
import dotenv from 'dotenv'
import { uploadDirectory } from '../../utils/helper';
dotenv.config();

const subscriptionKey = process.env.AZURE_WHISPER_KEY;
const endpoint = process.env.AZURE_WHISPER_URL;
const serviceRegion = process.env.AZURE_WHISPER_REGION;

const args = process.argv.slice(2);

const audioFileName = args[0];
const transcriptionFileName = args[1];
const audioFilePath = `${uploadDirectory}/${audioFileName}`;
const transcriptionFilePath = `${uploadDirectory}/transcription/${transcriptionFileName}`;

let fullText = '';

function transcriptionStream(){
    const speechConfig = SpeechConfig.fromSubscription(
        subscriptionKey as string, 
        serviceRegion as string
    );

    speechConfig.speechRecognitionLanguage = "pt-BR";

    const pushStream = AudioInputStream.createPushStream();
    const fileStream = fs.createReadStream(audioFilePath);
    const writeStream = fs.createWriteStream(transcriptionFilePath);

    fileStream.on('data', (chunk) => {
        console.log(`Enviando chunk de áudio: ${chunk.length} bytes`);  
        pushStream.write(chunk as any);
    });

    fileStream.on('end', () => {
        console.log('Fim do arquivo de áudio');
        pushStream.close();
    });

    fileStream.on('error', (err) => {
        console.error('Erro no stream de áudio:', err);
        pushStream.close();
    });

    const audioConfig = AudioConfig.fromStreamInput(pushStream);
    const speechRecognizer = new SpeechRecognizer(speechConfig, audioConfig);

    speechRecognizer.recognizing = (s, e) => {
        if(e.result.reason === ResultReason.RecognizingSpeech) {
            console.log(`Reconhecimento em andamento: ${e.result.text}`);
        }
    };

    speechRecognizer.recognized = (s, e) => {
        if(e.result.reason === ResultReason.RecognizedSpeech) {
            console.log(`Reconhecimento concluído: ${e.result.text}`);
            fullText += e.result.text;
            writeStream.write(fullText);
        } else if(e.result.reason === ResultReason.NoMatch) {
            console.log('Nenhuma fala detectada');
        }
    };

    speechRecognizer.canceled = (s, e) => {
        console.error(`Reconhecimento cancelado: ${e.reason}`);
        if (e.reason === CancellationReason.Error) {
            console.error(`Código do erro: ${e.errorCode}`);
            console.error(`Detalhes do erro: ${e.errorDetails}`);
        }
    speechRecognizer.stopContinuousRecognitionAsync();
    };

    speechRecognizer.sessionStopped = (s, e) => {
        console.log(`Sessão encerrada: ${e.sessionId}`);
        speechRecognizer.stopContinuousRecognitionAsync();
    };

    speechRecognizer.startContinuousRecognitionAsync();
}

transcriptionStream();