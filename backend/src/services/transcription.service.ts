import fs from 'fs';
import { AudioConfig, AudioInputStream, ResultReason, SpeechConfig, SpeechRecognizer } from 'microsoft-cognitiveservices-speech-sdk';
import dotenv from 'dotenv'
import { uploadDirectory } from '../../utils/helper';
dotenv.config();

const subscriptionKey = process.env.AZURE_WHISPER_KEY;
const endpoint = process.env.AZURE_WHISPER_URL;
const serviceRegion = process.env.AZURE_WHISPER_REGION;

const args = process.argv.slice(2);

const audioFileName = args[0];
const audioFilePath = `${uploadDirectory}/${audioFileName}`;

function transcriptionStream(){
    const speechConfig = SpeechConfig.fromSubscription(
        subscriptionKey as string, 
        serviceRegion as string
    );

    speechConfig.speechRecognitionLanguage = "pt-BR";

    const pushStream = AudioInputStream.createPushStream();
    const fileStream = fs.createReadStream(audioFilePath);

    fileStream.on('data', (chunk) => {
        console.log(`Enviando chunk de áudio: ${chunk.length} bytes`);  
        pushStream.write(chunk as any);
    });

    fileStream.on('end', () => {
        console.log('Fim do arquivo de áudio');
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
            fs.writeFileSync(`${uploadDirectory}/transcricao.txt`, e.result.text);
        } else if(e.result.reason === ResultReason.NoMatch) {
            console.log('Nenhuma fala detectada');
        }
    };

    speechRecognizer.startContinuousRecognitionAsync();

    transcriptionStream();
}