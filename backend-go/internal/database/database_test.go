package database

import (
	"testing"

	"github.com/jackc/pgx/v5"
)

func TestParsePoolConfigSupabasePooler(t *testing.T) {
	supa, err := ParsePoolConfig("postgresql://postgres.ref:pass@aws-0-eu-west-1.pooler.supabase.com:6543/postgres?sslmode=require")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if supa.ConnConfig.DefaultQueryExecMode != pgx.QueryExecModeSimpleProtocol {
		t.Fatalf("expected simple protocol for Supabase pooler, got %v", supa.ConnConfig.DefaultQueryExecMode)
	}

	direct, err := ParsePoolConfig("postgresql://user:pass@localhost:5432/savi_dev")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if direct.ConnConfig.DefaultQueryExecMode == pgx.QueryExecModeSimpleProtocol {
		t.Fatal("expected default protocol for direct local Postgres")
	}
}
