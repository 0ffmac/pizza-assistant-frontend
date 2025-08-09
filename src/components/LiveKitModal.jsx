import { useState, useCallback } from "react";
import { LiveKitRoom, RoomAudioRenderer } from "@livekit/components-react";
import "@livekit/components-styles";
import SimpleVoiceAssistant from "./SimpleVoiceAssistant";

const LiveKitModal = ({ setShowSupport }) => {
  const [isSubmittingName, setIsSubmittingName] = useState(true);
  const [name, setName] = useState("");
  const [token, setToken] = useState(null);

  // Define the target LiveKit server URL here
  // IMPORTANT: Make sure this matches your LiveKit Cloud project URL
  // If you have multiple modals/rooms, you might pass this as a prop
  const LIVEKIT_SERVER_URL = "wss://momipizza-tzcydw1e.livekit.cloud";

  const getToken = useCallback(async (userName) => {
    try {
      
      // Pass the serverUrl to the token issuer
      // const response = await fetch(
      //   `https://livekit-token-issuer-pizza.comblog.workers.dev/getToken?name=${encodeURIComponent(userName)}&room=Informative&serverUrl=${encodeURIComponent(LIVEKIT_SERVER_URL)}`
      // );
      const response = await fetch(
        `https://livekit-token-issuer-pizza.comblog.workers.dev/getToken?name=${encodeURIComponent(userName)}&room=Informative`
      );

      if (!response.ok) {
        throw new Error(`Failed to get token. Status: ${response.status}`);
      }

      const data = await response.json();
      console.log("Token received:", data.token);
      setToken(data.token);
      setIsSubmittingName(false);
    } catch (error) {
      console.error("Error fetching token:", error);
      alert("Failed to connect. Please try again.");
      setShowSupport(false);
      setIsSubmittingName(true);
    }
  }, [setShowSupport]);

  const handleNameSubmit = (e) => {
    e.preventDefault();
    if (name.trim()) {
      getToken(name);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="support-room">
          {isSubmittingName ? (
            <form onSubmit={handleNameSubmit} className="name-form">
              <h2>Enter your name to connect with support</h2>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
              />
              <button type="submit">Connect</button>
              <button
                type="button"
                className="cancel-button"
                onClick={() => setShowSupport(false)}
              >
                Cancel
              </button>
            </form>
          ) : token ? (
            <LiveKitRoom
              serverUrl={LIVEKIT_SERVER_URL}
              token={token}
              connect={true}
              video={false}
              audio={true}
              onDisconnected={() => {
                setShowSupport(false);
                setToken(null);
                setIsSubmittingName(true);
              }}
            >
              <RoomAudioRenderer />
              <SimpleVoiceAssistant />
            </LiveKitRoom>
          ) : (
            <p className="text-center p-4">Connecting to support...</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LiveKitModal;