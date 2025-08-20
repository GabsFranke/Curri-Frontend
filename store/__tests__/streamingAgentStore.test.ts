import { useStreamingAgentStore } from "../streamingAgentStore";

describe("useStreamingAgentStore", () => {
  beforeEach(() => {
    // Reset store state before each test
    const store = useStreamingAgentStore.getState();
    store.reset();
  });

  describe("Initial State", () => {
    it("should have correct initial state", () => {
      const store = useStreamingAgentStore.getState();

      expect(store.isStreaming).toBe(false);
      expect(store.streamingContent).toBe("");
      expect(store.connectionStatus).toBe("idle");
    });
  });

  describe("Connection Status Management", () => {
    it("should update connection status", () => {
      const store = useStreamingAgentStore.getState();

      store.setConnectionStatus("connecting");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("connecting");

      store.setConnectionStatus("streaming");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("streaming");

      store.setConnectionStatus("closed");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("closed");
    });

    it("should handle error status", () => {
      const store = useStreamingAgentStore.getState();

      store.setConnectionStatus("error");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("error");
    });
  });

  describe("Streaming Content Management", () => {
    it("should set streaming content with string", () => {
      const store = useStreamingAgentStore.getState();

      store.setStreamingContent("Hello world");
      expect(useStreamingAgentStore.getState().streamingContent).toBe("Hello world");
    });

    it("should set streaming content with function", () => {
      const store = useStreamingAgentStore.getState();

      // Set initial content
      store.setStreamingContent("Hello");
      expect(useStreamingAgentStore.getState().streamingContent).toBe("Hello");

      // Append using function
      store.setStreamingContent((prev) => prev + " world");
      expect(useStreamingAgentStore.getState().streamingContent).toBe("Hello world");
    });

    it("should handle empty content", () => {
      const store = useStreamingAgentStore.getState();

      store.setStreamingContent("Some content");
      expect(useStreamingAgentStore.getState().streamingContent).toBe("Some content");

      store.setStreamingContent("");
      expect(useStreamingAgentStore.getState().streamingContent).toBe("");
    });
  });

  describe("Streaming State Management", () => {
    it("should update isStreaming flag", () => {
      const store = useStreamingAgentStore.getState();

      store.setIsStreaming(true);
      expect(useStreamingAgentStore.getState().isStreaming).toBe(true);

      store.setIsStreaming(false);
      expect(useStreamingAgentStore.getState().isStreaming).toBe(false);
    });
  });

  describe("Batch State Updates", () => {
    it("should update multiple state properties at once", () => {
      const store = useStreamingAgentStore.getState();

      store.setStreamingState({
        isStreaming: true,
        connectionStatus: "streaming",
        streamingContent: "Streaming data...",
      });

      const state = useStreamingAgentStore.getState();
      expect(state.isStreaming).toBe(true);
      expect(state.connectionStatus).toBe("streaming");
      expect(state.streamingContent).toBe("Streaming data...");
    });

    it("should partially update state", () => {
      const store = useStreamingAgentStore.getState();

      // Set initial state
      store.setStreamingState({
        isStreaming: true,
        connectionStatus: "streaming",
        streamingContent: "Initial content",
      });

      // Partial update
      store.setStreamingState({
        connectionStatus: "closed",
      });

      const state = useStreamingAgentStore.getState();
      expect(state.isStreaming).toBe(true); // Should remain unchanged
      expect(state.connectionStatus).toBe("closed"); // Should be updated
      expect(state.streamingContent).toBe("Initial content"); // Should remain unchanged
    });
  });

  describe("Reset Functionality", () => {
    it("should reset all state to initial values", () => {
      const store = useStreamingAgentStore.getState();

      // Set some state
      store.setStreamingState({
        isStreaming: true,
        connectionStatus: "streaming",
        streamingContent: "Some content",
      });

      // Verify state is set
      let state = useStreamingAgentStore.getState();
      expect(state.isStreaming).toBe(true);
      expect(state.connectionStatus).toBe("streaming");
      expect(state.streamingContent).toBe("Some content");

      // Reset
      store.reset();

      // Verify state is reset
      state = useStreamingAgentStore.getState();
      expect(state.isStreaming).toBe(false);
      expect(state.connectionStatus).toBe("idle");
      expect(state.streamingContent).toBe("");
    });
  });

  describe("Edge Cases", () => {
    it("should handle rapid state changes", () => {
      const store = useStreamingAgentStore.getState();

      store.setConnectionStatus("connecting");
      store.setConnectionStatus("streaming");
      store.setConnectionStatus("closed");

      expect(useStreamingAgentStore.getState().connectionStatus).toBe("closed");
    });

    it("should handle function-based content updates with empty initial state", () => {
      const store = useStreamingAgentStore.getState();

      store.setStreamingContent((prev) => prev + "First");
      expect(useStreamingAgentStore.getState().streamingContent).toBe("First");

      store.setStreamingContent((prev) => prev + " Second");
      expect(useStreamingAgentStore.getState().streamingContent).toBe("First Second");
    });
  });

  describe("Type Safety", () => {
    it("should only accept valid connection status values", () => {
      const store = useStreamingAgentStore.getState();

      // These should work (valid values)
      store.setConnectionStatus("idle");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("idle");

      store.setConnectionStatus("connecting");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("connecting");

      store.setConnectionStatus("streaming");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("streaming");

      store.setConnectionStatus("error");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("error");

      store.setConnectionStatus("closed");
      expect(useStreamingAgentStore.getState().connectionStatus).toBe("closed");
    });
  });
});