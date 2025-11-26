import { WebSocketServer, WebSocket } from "ws";
const wss = new WebSocketServer({
    port: 8000,
    host: "0.0.0.0" // Listen on all network interfaces so it can be accessed from other devices
});
const clients = new Set();
const messageHistory = [];
// Log messages to console
function logMessage(msg) {
    const logEntry = `[${msg.timestamp}] ${msg.type.toUpperCase()}: ${msg.message || `${msg.username} ${msg.type === "join" ? "joined" : "left"}`}`;
    console.log(logEntry);
}
wss.on("connection", (socket) => {
    console.log("New user connected");
    clients.add(socket);
    // Send message history to newly connected client
    if (messageHistory.length > 0) {
        socket.send(JSON.stringify({
            type: "history",
            messages: messageHistory.slice(-50) // Send last 50 messages
        }));
    }
    // Broadcast join message
    const joinMessage = {
        type: "join",
        username: `User${clients.size}`,
        timestamp: new Date().toISOString()
    };
    messageHistory.push(joinMessage);
    logMessage(joinMessage);
    // Broadcast join to all clients
    const joinBroadcast = JSON.stringify(joinMessage);
    clients.forEach((client) => {
        if (client !== socket && client.readyState === WebSocket.OPEN) {
            client.send(joinBroadcast);
        }
    });
    socket.on("message", (data) => {
        try {
            const messageText = data.toString();
            // Create message object
            const chatMessage = {
                type: "message",
                message: messageText,
                username: `User${Array.from(clients).indexOf(socket) + 1}`,
                timestamp: new Date().toISOString()
            };
            // Add to history
            messageHistory.push(chatMessage);
            // Log to console
            logMessage(chatMessage);
            // Broadcast to all connected clients
            const messageJson = JSON.stringify(chatMessage);
            clients.forEach((client) => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(messageJson);
                }
            });
        }
        catch (error) {
            console.error("Error handling message:", error);
        }
    });
    socket.on("close", () => {
        console.log("User disconnected");
        clients.delete(socket);
        // Broadcast leave message
        const leaveMessage = {
            type: "leave",
            username: `User${Array.from(clients).indexOf(socket) + 1}`,
            timestamp: new Date().toISOString()
        };
        messageHistory.push(leaveMessage);
        logMessage(leaveMessage);
        // Broadcast leave to remaining clients
        const leaveBroadcast = JSON.stringify(leaveMessage);
        clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(leaveBroadcast);
            }
        });
    });
    socket.on("error", (error) => {
        console.error("WebSocket error:", error);
    });
});
console.log("WebSocket server running on ws://0.0.0.0:8000");
console.log("You can access it from other devices on your network using your local IP address");
//# sourceMappingURL=index.js.map