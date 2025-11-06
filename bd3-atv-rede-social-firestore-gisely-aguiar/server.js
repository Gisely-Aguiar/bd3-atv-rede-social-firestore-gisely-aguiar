const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const admin = require('firebase-admin');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(express.static('public'));

// Configuração do EJS e arquivos estáticos
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rota principal
app.get('/', (req, res) => {
    res.render('index');
});

// Inicializar Firebase com Realtime Database
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    // ⚠️ SUBSTITUA pela URL do SEU Realtime Database:
    databaseURL: "https://rede-social-firebase-default-rtdb.firebaseio.com"
});

const db = admin.database();

// Conexão Socket.io
io.on('connection', (socket) => {
    console.log('👤 Usuário conectado:', socket.id);

    // Buscar posts anteriores
    socket.on('previousMessage', async () => {
        try {
            console.log('📨 Buscando posts anteriores...');
            const postsRef = db.ref('posts');
            
            postsRef.orderByChild('timestamp').limitToLast(50).once('value', (snapshot) => {
                const posts = [];
                snapshot.forEach((childSnapshot) => {
                    const post = childSnapshot.val();
                    post.key = childSnapshot.key; // Salvar a chave do Firebase
                    posts.push(post);
                });
                
                // Ordenar do mais recente para o mais antigo
                posts.sort((a, b) => b.timestamp - a.timestamp);
                
                console.log(`📝 ${posts.length} posts encontrados`);
                socket.emit('previousMessage', posts);
            });
            
        } catch (error) {
            console.error('❌ Erro ao buscar posts:', error);
            socket.emit('previousMessage', []);
        }
    });

    // Receber novo post
    socket.on('sendMessage', async (data) => {
        try {
            const postData = {
                usuario: data.usuario,
                mensagem: data.mensagem,
                timestamp: new Date().getTime(), // Timestamp em milissegundos
                id: socket.id + Date.now()
            };

            console.log('💾 Salvando post no Firebase...');
            
            // Salvar no Realtime Database
            const newPostRef = db.ref('posts').push();
            await newPostRef.set(postData);

            console.log('✅ Post salvo no Firebase:', postData.usuario, '-', postData.mensagem);
            
            // Enviar para todos os usuários
            io.emit('receivedMessage', postData);
            
        } catch (error) {
            console.error('❌ Erro ao salvar post:', error);
        }
    });

    socket.on('disconnect', () => {
        console.log('👋 Usuário desconectado:', socket.id);
    });
});

server.listen(3000, () => {
    console.log('🚀 Servidor rodando na porta 3000');
    console.log('📱 Acesse: http://localhost:3000');
    console.log('🔥 Conectado ao Firebase Realtime Database');
});