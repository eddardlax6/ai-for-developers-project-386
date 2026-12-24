package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/eddardlax6/ai-for-developers-project-386/internal/calendar"
)

func main() {
	addr := os.Getenv("LISTEN_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	server := &http.Server{
		Addr:              addr,
		Handler:           calendar.NewHandler(calendar.NewStore(calendar.DemoMeetingTypes()...), time.Now),
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Fatal(server.ListenAndServe())
}
