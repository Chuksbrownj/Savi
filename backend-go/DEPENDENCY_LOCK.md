# Go dependency lock gate

`go.sum` is mandatory before release. Generate it only with normal Go checksum verification enabled:

```bash
cd backend-go
go mod tidy
go mod verify
go test ./...
go vet ./...
go build ./cmd/api
```

Review `go.mod`/`go.sum`, commit both, and rerun from a clean checkout. Do not use `GONOSUMDB=*`, `GOSUMDB=off`, vendored unknown archives, or hand-written checksum entries to bypass this gate.
