import { useEffect, useRef, useState } from "react";
import "./App.css";

interface ChatMessage {
  type: "message" | "join" | "leave" | "history";
  username?: string;
  message?: string;
  timestamp: string;
  messages?: ChatMessage[];
}

function App() {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [serverUrl, setServerUrl] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Get local IP address for sharing
  useEffect(() => {
    const getLocalIP = () => {
      const hostname = window.location.hostname;
      if (hostname === "localhost" || hostname === "127.0.0.1") {
        // Try to get local IP from WebRTC
        const pc = new RTCPeerConnection({ iceServers: [] });
        pc.createDataChannel("");
        pc.createOffer().then(offer => pc.setLocalDescription(offer));
        let found = false;
        pc.onicecandidate = (event) => {
          if (event.candidate && !found) {
            const candidate = event.candidate.candidate;
            const match = candidate.match(/([0-9]{1,3}(\.[0-9]{1,3}){3})/);
            if (match && !match[1].startsWith("127.") && !match[1].startsWith("169.254.")) {
              setServerUrl(`http://${match[1]}:5173`);
              found = true;
              pc.close();
            }
          }
        };
        // Fallback: show placeholder after timeout
        setTimeout(() => {
          setServerUrl((prev) => prev || "http://YOUR_LOCAL_IP:5173");
        }, 2000);
      } else {
        setServerUrl(`http://${hostname}:5173`);
      }
    };
    getLocalIP();
  }, []);

  useEffect(() => {
    // Get WebSocket URL - use current hostname with port 8000
    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsHost = window.location.hostname === "localhost" 
      ? "localhost" 
      : window.location.hostname;
    const wsUrl = `${wsProtocol}//${wsHost}:8000`;

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log("Connected to WebSocket server");
      setIsConnected(true);
      setSocket(ws);
    };

    ws.onmessage = (e) => {
      try {
        const data: ChatMessage = JSON.parse(e.data);
        
        if (data.type === "history") {
          // Load message history
          setMessages(data.messages || []);
        } else {
          // Add new message
          setMessages((prev) => [...prev, data]);
        }
      } catch (error) {
        console.error("Error parsing message:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
      setIsConnected(false);
    };

    ws.onclose = () => {
      console.log("Disconnected from WebSocket server");
      setIsConnected(false);
      setSocket(null);
    };

    return () => {
      ws.close();
    };
  }, []);

  function sendMessage() {
    if (!socket || socket.readyState !== WebSocket.OPEN || !inputValue.trim()) {
      return;
    }
    
    socket.send(inputValue.trim());
    setInputValue("");
    inputRef.current?.focus();
  }

  function handleKeyPress(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      sendMessage();
    }
  }

  function formatTime(timestamp: string) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function copyLink() {
    const link = serverUrl || window.location.href;
    navigator.clipboard.writeText(link).then(() => {
      alert("Link copied to clipboard!");
    });
  }

  return (
    <div className="chat-container">
      <div className="chat-header">
        <h1>Simple Chat</h1>
        <div className="connection-status">
          <span className={`status-indicator ${isConnected ? "connected" : "disconnected"}`}></span>
          <span>{isConnected ? "Connected" : "Disconnected"}</span>
        </div>
        {serverUrl && (
          <div className="share-section">
            <p>Share this link with friends on the same WiFi:</p>
            <div className="link-container">
              <input 
                type="text" 
                value={serverUrl} 
                readOnly 
                className="link-input"
              />
              <button onClick={copyLink} className="copy-button">Copy Link</button>
            </div>
          </div>
        )}
      </div>

      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="empty-state">
            <p>No messages yet. Start chatting!</p>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div key={index} className={`message ${msg.type}`}>
              {msg.type === "message" && (
                <>
                  <div className="message-header">
                    <span className="username">{msg.username || "Anonymous"}</span>
                    <span className="timestamp">{formatTime(msg.timestamp)}</span>
                  </div>
                  <div className="message-content">{msg.message}</div>
                </>
              )}
              {msg.type === "join" && (
                <div className="system-message">
                  {msg.username || "Someone"} joined the chat
                </div>
              )}
              {msg.type === "leave" && (
                <div className="system-message">
                  {msg.username || "Someone"} left the chat
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="input-container">
        <input
          ref={inputRef}
          type="text"
          placeholder="Type a message..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyPress={handleKeyPress}
          disabled={!isConnected}
          className="message-input"
        />
        <button 
          onClick={sendMessage} 
          disabled={!isConnected || !inputValue.trim()}
          className="send-button"
        >
          Send
        </button>
      </div>
    </div>
  );
}

export default App;
