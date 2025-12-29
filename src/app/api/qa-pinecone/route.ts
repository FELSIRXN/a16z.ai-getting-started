import { Pinecone } from "@pinecone-database/pinecone";
import dotenv from "dotenv";
import { VectorDBQAChain } from "langchain/chains";
import { OpenAIEmbeddings } from "langchain/embeddings/openai";
import { OpenAI } from "langchain/llms/openai";
import { PineconeStore } from "langchain/vectorstores/pinecone";
import { StreamingTextResponse, LangChainStream } from "ai";
import { CallbackManager } from "langchain/callbacks";
import { currentUser } from "@clerk/nextjs/server";
import arcjet, { shield, fixedWindow, detectBot } from "@arcjet/next";
import { NextResponse } from "next/server";

dotenv.config({ path: `.env.local` });

// The arcjet instance is created outside of the handler
const aj = arcjet({
  key: process.env.ARCJET_KEY!, // Get your site key from https://app.arcjet.com
  rules: [
    // Arcjet Shield protects against common attacks e.g. SQL injection
    shield({
      mode: "LIVE",
    }),
    // Create a fixed window rate limit. Other algorithms are supported.
    fixedWindow({
      mode: "LIVE", // will block requests. Use "DRY_RUN" to log only
      characteristics: ["userId"], // Rate limit based on the Clerk userId
      window: "60s", // 60 second fixed window
      max: 10, // allow a maximum of 10 requests
    }),
    // Blocks all automated clients
    detectBot({
      mode: "LIVE", // will block requests. Use "DRY_RUN" to log only
      block: ["AUTOMATED"],
    }),
  ],
});

export async function POST(request: Request) {
  // #region agent log
  fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:38',message:'POST handler entry',data:{hasEnvVars:{pineconeKey:!!process.env.PINECONE_API_KEY,pineconeIndex:!!process.env.PINECONE_INDEX,openaiKey:!!process.env.OPENAI_API_KEY}},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
  // #endregion
  try {
    // Get the current user from Clerk
    const user = await currentUser();
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:42',message:'Clerk user check',data:{hasUser:!!user,userId:user?.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'})}).catch(()=>{});
    // #endregion
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Use Arcjet to protect the route
    const decision = await aj.protect(request, { userId: user.id });
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:48',message:'Arcjet decision',data:{isDenied:decision.isDenied(),reason:decision.reason?.toString()},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        return NextResponse.json(
          {
            error: "Too Many Requests",
            reason: decision.reason,
          },
          {
            status: 429,
          },
        );
      } else if (decision.reason.isBot()) {
        return NextResponse.json(
          {
            error: "Bots are not allowed",
            reason: decision.reason,
          },
          {
            status: 403,
          },
        );
      } else {
        return NextResponse.json(
          {
            error: "Unauthorized",
            reason: decision.reason,
          },
          {
            status: 401,
          },
        );
      }
    }

    const { prompt } = await request.json();
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:84',message:'Before Pinecone init',data:{hasPrompt:!!prompt,promptLength:prompt?.length,pineconeKeyLength:process.env.PINECONE_API_KEY?.length||0,pineconeIndex:process.env.PINECONE_INDEX},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    const pineconeStartTime = Date.now();
    const client = new Pinecone({
      apiKey: process.env.PINECONE_API_KEY || "",
    });
    const pineconeIndex = client.Index(process.env.PINECONE_INDEX || "");
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:88',message:'Before vectorStore init',data:{pineconeInitTime:Date.now()-pineconeStartTime},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion

    const vectorStoreStartTime = Date.now();
    const vectorStore = await PineconeStore.fromExistingIndex(
      new OpenAIEmbeddings({ openAIApiKey: process.env.OPENAI_API_KEY }),
      { pineconeIndex },
    );
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:94',message:'After vectorStore init',data:{vectorStoreInitTime:Date.now()-vectorStoreStartTime,hasVectorStore:!!vectorStore},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion

    const { stream, handlers } = LangChainStream();
    const model = new OpenAI({
      streaming: true,
      modelName: "gpt-3.5-turbo-16k",
      openAIApiKey: process.env.OPENAI_API_KEY,
      callbackManager: CallbackManager.fromHandlers(handlers),
    });
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:101',message:'Before chain.call',data:{hasModel:!!model,hasStream:!!stream,openaiKeyLength:process.env.OPENAI_API_KEY?.length||0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion

    const chain = VectorDBQAChain.fromLLM(model, vectorStore, {
      k: 1,
      returnSourceDocuments: true,
    });
    const chainCallStartTime = Date.now();
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:108',message:'Calling chain.call',data:{query:prompt},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    chain.call({ query: prompt }).catch((error) => {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:110',message:'Chain.call error caught',data:{errorMessage:error?.message,errorStack:error?.stack,errorName:error?.name,chainCallTime:Date.now()-chainCallStartTime},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      console.error("Chain call error:", error);
    });

    return new StreamingTextResponse(stream);
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/8446c92f-e0cb-4d88-8c13-5cffc0f9f5c2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'route.ts:116',message:'Top-level catch block',data:{errorMessage:error?.message,errorStack:error?.stack,errorName:error?.name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'})}).catch(()=>{});
    // #endregion
    console.error("API route error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
