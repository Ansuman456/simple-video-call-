const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const rooms = {};

app.get('/', (req, res) => {
    res.send('WebRTC Signaling Server is running');
});

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('join-room', (roomId) => {
        console.log(`User ${socket.id} joining room: ${roomId}`);

        if (!rooms[roomId]) {
            rooms[roomId] = new Set();
        }

        const existingUsers = Array.from(rooms[roomId]);

        rooms[roomId].add(socket.id);
        socket.join(roomId);

        socket.roomId = roomId;

        socket.to(roomId).emit('user-joined', socket.id);

        socket.emit('existing-users', existingUsers);

        console.log(`Room ${roomId} now has ${rooms[roomId].size} users`);
    });

    socket.on('offer', ({ targetId, offer }) => {
        console.log(`Offer from ${socket.id} to ${targetId}`);
        io.to(targetId).emit('offer', {
            senderId: socket.id,
            offer: offer
        });
    });

    socket.on('answer', ({ targetId, answer }) => {
        console.log(`Answer from ${socket.id} to ${targetId}`);
        io.to(targetId).emit('answer', {
            senderId: socket.id,
            answer: answer
        });
    });

    socket.on('ice-candidate', ({ targetId, candidate }) => {
        console.log(`ICE candidate from ${socket.id} to ${targetId}`);
        io.to(targetId).emit('ice-candidate', {
            senderId: socket.id,
            candidate: candidate
        });
    });

    socket.on('leave-room', () => {
        handleUserLeaving(socket);
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        handleUserLeaving(socket);
    });
});

function handleUserLeaving(socket) {
    const roomId = socket.roomId;

    if (roomId && rooms[roomId]) {
        rooms[roomId].delete(socket.id);
        socket.leave(roomId);

        socket.to(roomId).emit('user-left', socket.id);

        console.log(`User ${socket.id} left room ${roomId}`);
        console.log(`Room ${roomId} now has ${rooms[roomId].size} users`);

        if (rooms[roomId].size === 0) {
            delete rooms[roomId];
            console.log(`Room ${roomId} deleted (empty)`);
        }
    }
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`Signaling server running on http://localhost:${PORT}`);
});
