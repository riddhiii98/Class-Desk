import type { z } from "zod";
import { getEnvironmentStatus } from "@/lib/env";

export class AiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigurationError";
  }
}

export class AiProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiProviderError";
  }
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Call the configured server-side LLM provider (Gemini or OpenAI) and validate JSON output with Zod.
 */
export async function generateStructuredAiJson<TSchema extends z.ZodTypeAny>({
  systemPrompt,
  userPrompt,
  schema,
}: {
  systemPrompt: string;
  userPrompt: string;
  schema: TSchema;
}): Promise<z.infer<TSchema>> {
  const env = getEnvironmentStatus();
  if (!env.aiConfigured) {
    throw new AiConfigurationError(
      `CLUB DESK AI is not configured. Add ${
        env.aiProvider === "openai" ? "OPENAI_API_KEY" : "GEMINI_API_KEY"
      } in .env.local to enable live AI suggestions.`
    );
  }

  let rawText = "";

  if (env.aiProvider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
    const model = process.env.CLUB_DESK_AI_MODEL?.trim() || "gpt-4o-mini";
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      throw new AiProviderError(
        `OpenAI request failed with status ${response.status}.`
      );
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    rawText = payload.choices?.[0]?.message?.content ?? "";
  } else {
    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    const model =
      process.env.CLUB_DESK_AI_MODEL?.trim() || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      throw new AiProviderError(
        `Gemini request failed with status ${response.status}.`
      );
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawText));
  } catch {
    throw new AiProviderError("AI provider returned malformed JSON.");
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AiProviderError(
      "AI response failed schema validation before display."
    );
  }

  return validated.data;
}
