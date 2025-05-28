"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import SendIcon from "@mui/icons-material/Send";
// import { useUiStore } from "@/store/uiStore"; // For model group selection later

const chatPanelWidth = 320; // Example width, can be adjusted

const ChatInterface = () => {
  // const { selectedModelGroup, setSelectedModelGroup } = useUiStore();

  // Placeholder state for messages and input
  const [messages, setMessages] = React.useState([
    {
      id: 1,
      sender: "agent",
      text: "Welcome to TalentCV! How can I assist you today?",
    },
    // { id: 2, sender: "user", text: "I need help with my resume." },
  ]);
  const [inputText, setInputText] = React.useState("");

  const handleSendMessage = () => {
    if (inputText.trim() === "") return;
    // Placeholder: Add message to state and simulate agent response
    setMessages([
      ...messages,
      { id: Date.now(), sender: "user", text: inputText },
    ]);
    setInputText("");
    // Simulate agent response
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, sender: "agent", text: "Thinking..." },
      ]);
    }, 1000);
  };

  return (
    <Paper
      elevation={2}
      sx={{
        width: { md: chatPanelWidth },
        flexShrink: { md: 0 },
        height: "100vh", // Full height
        position: "sticky", // Sticky chat panel
        top: 0,
        display: "flex",
        flexDirection: "column",
        // borderLeft: (theme) => `1px solid ${theme.palette.divider}`, // Visual separation
        p: 2,
        boxSizing: "border-box",
      }}
    >
      <Typography variant="h6" gutterBottom sx={{ textAlign: "center" }}>
        AI Assistant
      </Typography>
      {/* Placeholder for Agent Selector & Model Group Selector */}
      {/* <Box sx={{ mb: 1, display: 'flex', justifyContent: 'space-around' }}>
        <Typography variant="caption">Agent: General</Typography>
        <Typography variant="caption">Model: {selectedModelGroup}</Typography>
      </Box> */}
      <Box
        sx={{
          flexGrow: 1,
          overflowY: "auto",
          mb: 2,
          display: "flex",
          flexDirection: "column",
          gap: 1,
        }}
      >
        {messages.map((msg) => (
          <Box
            key={msg.id}
            sx={{
              alignSelf: msg.sender === "user" ? "flex-end" : "flex-start",
              bgcolor: msg.sender === "user" ? "primary.main" : "grey.300",
              color:
                msg.sender === "user" ? "primary.contrastText" : "text.primary",
              p: 1.5,
              borderRadius: 2,
              maxWidth: "80%",
            }}
          >
            <Typography variant="body2">{msg.text}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: "flex", alignItems: "center" }}>
        <TextField
          fullWidth
          variant="outlined"
          size="small"
          placeholder="Type your message..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyPress={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSendMessage();
            }
          }}
        />
        <IconButton color="primary" onClick={handleSendMessage} sx={{ ml: 1 }}>
          <SendIcon />
        </IconButton>
      </Box>
    </Paper>
  );
};

export default ChatInterface;
