package main

import (
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func TestDateValidation(t *testing.T) {
	for _, tc := range []struct {
		start, end string
		valid      bool
	}{
		{"2026-11-01", "2026-11-20", true},
		{"2026-11-01", "2026-11-01", true},
		{"2026-11-20", "2026-11-01", false},
		{"2026-02-30", "2026-03-01", false},
		{"", "2026-11-01", false},
	} {
		if got := validDates(tc.start, tc.end); got != tc.valid {
			t.Errorf("%q..%q: got %v", tc.start, tc.end, got)
		}
	}
}

func TestRoleBoundaries(t *testing.T) {
	for _, tc := range []struct {
		role         string
		manage, edit int
	}{{"manager", 200, 200}, {"foreman", 403, 200}, {"client", 403, 403}, {"master", 403, 403}} {
		t.Run(tc.role, func(t *testing.T) {
			app := fiber.New()
			app.Use(func(c *fiber.Ctx) error { c.Locals("user", user{Role: tc.role}); return c.Next() })
			app.Get("/manage", func(c *fiber.Ctx) error {
				if err := manager(c); err != nil {
					return err
				}
				return c.SendStatus(200)
			})
			app.Get("/edit", func(c *fiber.Ctx) error {
				if err := editor(c); err != nil {
					return err
				}
				return c.SendStatus(200)
			})
			for path, want := range map[string]int{"/manage": tc.manage, "/edit": tc.edit} {
				resp, err := app.Test(httptest.NewRequest("GET", path, nil))
				if err != nil {
					t.Fatal(err)
				}
				resp.Body.Close()
				if resp.StatusCode != want {
					t.Errorf("%s got %d want %d", path, resp.StatusCode, want)
				}
			}
		})
	}
}

func TestMissingSessionDenied(t *testing.T) {
	s := server{}
	app := fiber.New()
	app.Get("/private", s.auth, func(c *fiber.Ctx) error { return c.SendStatus(200) })
	resp, err := app.Test(httptest.NewRequest("GET", "/private", nil))
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 401 {
		t.Fatalf("got %d; expected 401", resp.StatusCode)
	}
}

func TestSessionKeysAreHashed(t *testing.T) {
	key := tokenKey("secret-token")
	if len(key) != len("session:")+64 {
		t.Fatal("Session token must be SHA-256 hashed")
	}
	if tokenKey("another-token") == key {
		t.Fatal("Different tokens must produce different keys")
	}
}
