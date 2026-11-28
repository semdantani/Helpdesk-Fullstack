import { create } from "zustand";
import axios from "axios";
import * as signalR from "@microsoft/signalr";

const API_URL = "https://helpdeskapi-sem.somee.com";

const useComplaintStore = create((set, get) => ({
  complaints: [],
  isLoading: false,
  error: null,

  fetchComplaints: async (token) => {
    set({ isLoading: true, error: null });

    try {
      const response = await axios.get(`${API_URL}/api/Complaints`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      console.log("Complaints received:", response.data);

      set({
        complaints: response.data,
        isLoading: false,
      });
    } catch (err) {
      console.error(
        "Fetch error:",
        err.response?.status,
        err.response?.data || err.message,
      );

      set({
        error: "Failed to load complaints.",
        isLoading: false,
      });
    }
  },

  updateStatus: async (id, newStatus, solutionText, token) => {
    try {
      await axios.put(
        `${API_URL}/api/Complaints/${id}/status`,
        {
          status: newStatus,
          solution: solutionText,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      set((state) => ({
        complaints: state.complaints.map((c) =>
          c.id === id ? { ...c, status: newStatus, solution: solutionText } : c,
        ),
      }));
    } catch (err) {
      console.error(
        "Update Failed:",
        err.response?.status,
        err.response?.data || err.message,
      );
    }
  },

  deleteComplaint: async (id, token) => {
    try {
      await axios.delete(`${API_URL}/api/Complaints/${id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      set((state) => ({
        complaints: state.complaints.filter((c) => c.id !== id),
      }));
    } catch (err) {
      console.error(
        "Delete failed:",
        err.response?.status,
        err.response?.data || err.message,
      );
    }
  },

  initializeSignalR: () => {
    if (
      window.signalRConnection &&
      window.signalRConnection.state !== signalR.HubConnectionState.Disconnected
    ) {
      return;
    }

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_URL}/complaintHub`)
      .withAutomaticReconnect()
      .build();

    window.signalRConnection = connection;

    connection.on("ReceiveNewComplaint", (newComplaint) => {
      console.log("Live Complaint Received!", newComplaint);

      set((state) => {
        const alreadyExists = state.complaints.some(
          (c) => c.id === newComplaint.id,
        );

        if (alreadyExists) return state;

        return {
          complaints: [newComplaint, ...state.complaints],
        };
      });
    });

    connection.on("ReceiveStatusUpdate", (updatedComplaint) => {
      console.log("Live Status Update Received!", updatedComplaint);

      set((state) => ({
        complaints: state.complaints.map((c) =>
          c.id === updatedComplaint.id ? { ...c, ...updatedComplaint } : c,
        ),
      }));
    });

    connection
      .start()
      .then(() => {
        console.log("SignalR Connected Successfully to Somee!");
      })
      .catch((err) => {
        console.error("SignalR Connection Error:", err);
      });
  },
}));

export default useComplaintStore;
