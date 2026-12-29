import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  clearSessionCookie,
  getSession,
  hashPin,
  setSessionCookie,
} from "@/lib/auth";
import {
  DbPlayerRow,
  getSupabaseAdmin,
  isSupabaseConfigured,
  loadPlayerHoldings,
  loadFullGameState,
  mapDbPlayer,
} from "@/lib/supabaseAdmin";

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not connected yet." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const { action } = body as { action?: string };

    // 1. Unlock Admin Panel with Host Password
    if (action === "admin_login") {
      const password = String(body.password || "");
      const expected = process.env.ADMIN_PASSWORD || "";
      if (!expected) {
        return NextResponse.json(
          { error: "ADMIN_PASSWORD is not set on the server." },
          { status: 500 }
        );
      }
      if (password !== expected) {
        return NextResponse.json(
          { error: "Incorrect Admin Password." },
          { status: 401 }
        );
      }

      const current = await getSession();
      await setSessionCookie({ playerId: current.playerId, isAdmin: true });

      // Mark current player as admin in DB if signed in
      if (current.playerId) {
        const supabase = getSupabaseAdmin();
        await supabase
          .from("players")
          .update({ is_admin: true })
          .eq("id", current.playerId);
      }

      return NextResponse.json({ ok: true, isAdmin: true });
    }

    // 2. Join or Sign In with Display Name + 4-digit PIN
    const rawName = String(body.name || "").trim();
    const pin = String(body.pin || "").trim();

    if (rawName.length < 2 || rawName.length > 24) {
      return NextResponse.json(
        { error: "Name must be between 2 and 24 characters." },
        { status: 400 }
      );
    }
    if (!/^\d{4}$/.test(pin)) {
      return NextResponse.json(
        { error: "PIN must be exactly 4 digits (e.g. 1234)." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const pinHash = hashPin(pin);

    // Case-insensitive lookup by name
    const { data: existing, error: lookupErr } = await supabase
      .from("players")
      .select("*")
      .ilike("name", rawName)
      .maybeSingle<DbPlayerRow>();

    if (lookupErr) throw lookupErr;

    const currentSession = await getSession();

    if (action === "login") {
      if (!existing) {
        return NextResponse.json(
          { error: "No trader found with that name. Try joining as a new trader!" },
          { status: 404 }
        );
      }
      if (existing.pin_hash !== pinHash) {
        return NextResponse.json(
          { error: "Wrong 4-digit PIN for that trader." },
          { status: 401 }
        );
      }
      const playerHoldings = await loadPlayerHoldings(supabase, [existing.id]);
      await setSessionCookie({
        playerId: existing.id,
        isAdmin: existing.is_admin || currentSession.isAdmin,
      });
      return NextResponse.json({
        ok: true,
        player: mapDbPlayer(existing, playerHoldings[existing.id] || {}),
        isAdmin: existing.is_admin || currentSession.isAdmin,
      });
    }

    // Default: Join as new trader (or sign in if exact name + PIN match)
    if (existing) {
      if (existing.pin_hash === pinHash) {
        const playerHoldings = await loadPlayerHoldings(supabase, [existing.id]);
        await setSessionCookie({
          playerId: existing.id,
          isAdmin: existing.is_admin || currentSession.isAdmin,
        });
        return NextResponse.json({
          ok: true,
          player: mapDbPlayer(existing, playerHoldings[existing.id] || {}),
          isAdmin: existing.is_admin || currentSession.isAdmin,
        });
      }
      return NextResponse.json(
        { error: "That trader name is already taken. Pick another or sign in with your PIN." },
        { status: 409 }
      );
    }

    const { state } = await loadFullGameState();
    const newId = `player-${crypto.randomUUID().slice(0, 8)}`;

    const { data: created, error: createErr } = await supabase
      .from("players")
      .insert({
        id: newId,
        name: rawName,
        pin_hash: pinHash,
        is_admin: currentSession.isAdmin,
        cash: state.settings.startingCash,
        has_borrowed: false,
        loan_owed: 0,
        total_dividends_earned: 0,
        last_trade_at: null,
      })
      .select("*")
      .single<DbPlayerRow>();

    if (createErr) throw createErr;

    await setSessionCookie({
      playerId: created.id,
      isAdmin: created.is_admin || currentSession.isAdmin,
    });

    return NextResponse.json({
      ok: true,
      player: mapDbPlayer(created),
      isAdmin: created.is_admin || currentSession.isAdmin,
    });
  } catch (err) {
    console.error("POST /api/auth failed:", err);
    return NextResponse.json(
      { error: "Authentication failed." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
