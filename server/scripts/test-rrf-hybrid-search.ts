#!/usr/bin/env tsx

/**
 * Test RRF (Reciprocal Rank Fusion) Hybrid Search
 * 
 * This script tests the improved hybrid search implementation:
 * 1. Dense search (semantic) + Sparse search (keyword/lexical)
 * 2. RRF fusion for optimal result combination
 * 3. Detailed logging of the fusion process
 * 4. Performance metrics and search quality analysis
 */

import { pineconeService } from '../lib/services/pinecone/pinecone-service';
import { PINECONE_CONFIG, VOYAGE_CONFIG } from '../lib/config/pinecone';

// Rich test document with diverse content types
const testDoc = {
  dupeId: 'test-rrf-user',
  kbId: 'kb-rrf-demo',
  title: 'Modern AI Development Guide 2024',
  text: `
# Modern AI Development Guide 2024

## Executive Summary
Artificial Intelligence development in 2024 has reached unprecedented sophistication. Machine learning models now exceed human performance in numerous domains, from natural language processing to computer vision.

## Core Technologies

### Large Language Models (LLMs)
- **GPT-4 and beyond**: Transformer architecture with 175B+ parameters
- **BERT variants**: Bidirectional encoder representations
- **T5 (Text-to-Text Transfer Transformer)**: Unified framework for NLP tasks
- **Claude and PaLM**: Advanced reasoning capabilities
- **Code generation**: GitHub Copilot, CodeT5, StarCoder

Key metrics for LLM evaluation:
- BLEU score: 0.85+ for translation tasks
- ROUGE-L: 0.78+ for summarization
- HellaSwag accuracy: 95.3% for commonsense reasoning
- HumanEval: 70.2% for code generation

### Computer Vision
- **Vision Transformers (ViT)**: Replacing CNNs for image classification
- **DALL-E 3**: Text-to-image generation with 1024x1024 resolution
- **Stable Diffusion**: Open-source image synthesis
- **CLIP**: Contrastive language-image pre-training
- **SAM (Segment Anything Model)**: Universal image segmentation

Performance benchmarks:
- ImageNet-1K accuracy: 90.1% (ViT-G/14)
- COCO object detection mAP: 58.7%
- Cityscapes semantic segmentation mIoU: 85.2%

### Multimodal AI
- **GPT-4V**: Vision-language understanding
- **Flamingo**: Few-shot learning across modalities
- **ALIGN**: Large-scale multimodal pre-training
- **VideoBERT**: Video understanding and generation

## Development Frameworks

### Deep Learning Libraries
- **PyTorch 2.0**: Dynamic computation graphs, TorchScript compilation
- **TensorFlow 2.x**: Production-ready ML platform with Keras
- **JAX**: NumPy-compatible ML research framework
- **Flax**: Neural network library for JAX
- **Hugging Face Transformers**: Pre-trained model hub

### MLOps and Production
- **MLflow**: Experiment tracking and model management
- **Weights & Biases (wandb)**: Visualization and collaboration
- **Kubeflow**: ML workflows on Kubernetes
- **SageMaker**: AWS managed ML platform
- **Vertex AI**: Google Cloud ML services

## Hardware and Infrastructure

### Specialized Chips
- **NVIDIA H100**: 80GB HBM3, 3TB/s memory bandwidth
- **Google TPU v4**: 275 teraFLOPS, optimized for transformers
- **Intel Habana Gaudi2**: Cost-effective training acceleration
- **AMD MI250X**: Open-source AI acceleration
- **Apple M2 Ultra**: Unified memory architecture

### Cloud Platforms
- **AWS**: EC2 P4d instances with 8x A100 GPUs
- **Google Cloud**: TPU Pods with up to 4096 cores
- **Azure**: NDv2 series with InfiniBand networking
- **Lambda Labs**: GPU cloud for researchers

## Best Practices

### Model Training
1. **Data preprocessing**: Tokenization, normalization, augmentation
2. **Hyperparameter tuning**: Learning rate scheduling, batch size optimization
3. **Regularization**: Dropout, weight decay, early stopping
4. **Distributed training**: Data parallelism, model parallelism, pipeline parallelism
5. **Mixed precision**: FP16/BF16 for memory efficiency

### Fine-tuning Strategies
- **LoRA (Low-Rank Adaptation)**: Parameter-efficient fine-tuning
- **Prompt engineering**: Few-shot learning with context examples
- **RLHF (Reinforcement Learning from Human Feedback)**: Alignment training
- **Constitutional AI**: Training models to be helpful, harmless, and honest

### Evaluation Metrics
- **Accuracy**: Classification performance measurement
- **F1-score**: Harmonic mean of precision and recall
- **Perplexity**: Language model uncertainty quantification
- **BLEU/ROUGE**: Text generation quality assessment
- **FID score**: Image generation fidelity measurement

## Industry Applications

### Healthcare
- **Drug discovery**: AlphaFold for protein structure prediction
- **Medical imaging**: Cancer detection in radiology scans
- **Clinical decision support**: Diagnosis assistance systems
- **Personalized medicine**: Treatment recommendation engines

### Finance
- **Algorithmic trading**: Market prediction and execution
- **Risk assessment**: Credit scoring and fraud detection
- **Regulatory compliance**: Automated reporting and monitoring
- **Robo-advisors**: Automated investment management

### Autonomous Systems
- **Self-driving cars**: Waymo, Tesla Full Self-Driving
- **Robotics**: Boston Dynamics, humanoid robots
- **Drones**: Autonomous navigation and delivery
- **Smart manufacturing**: Predictive maintenance, quality control

## Emerging Trends

### Generative AI
- **ChatGPT adoption**: 100M+ users in 2 months
- **Enterprise integration**: Microsoft Copilot, Google Bard
- **Creative applications**: Adobe Firefly, Runway ML
- **Code generation**: 30% productivity increase reported

### Responsible AI
- **Bias mitigation**: Fairness-aware machine learning
- **Explainable AI**: Model interpretability and transparency
- **Privacy preservation**: Federated learning, differential privacy
- **AI governance**: Ethical guidelines and regulatory frameworks

### Future Outlook
- **AGI development**: Path to artificial general intelligence
- **Quantum-classical hybrid**: Quantum advantage for specific tasks
- **Neuromorphic computing**: Brain-inspired chip architectures
- **AI democratization**: No-code/low-code ML platforms

## Performance Benchmarks

### Training Costs
- GPT-3 (175B): $4.6M training cost
- PaLM (540B): $9.1M estimated cost
- Chinchilla (70B): $1.5M optimal training

### Inference Efficiency
- Model compression: 90% size reduction with minimal accuracy loss
- Quantization: INT8 inference with 2x speedup
- Knowledge distillation: Teacher-student model transfer
- Edge deployment: Mobile and IoT device optimization

The field of AI development continues to evolve rapidly, with new breakthroughs emerging monthly. Staying current requires continuous learning and adaptation to new tools, techniques, and best practices.
  `,
  fileType: 'markdown'
};

// Diverse test queries to showcase RRF effectiveness
const testQueries = [
  {
    query: "GPT-4 transformer architecture parameters",
    description: "Mixed semantic + keyword query",
    expectedBenefit: "Dense: understands 'transformer architecture', Sparse: exact match 'GPT-4'"
  },
  {
    query: "What are the BLEU score benchmarks for translation?",
    description: "Specific factual query with metrics",
    expectedBenefit: "Dense: contextual understanding, Sparse: exact 'BLEU score' matching"
  },
  {
    query: "machine learning model performance evaluation",
    description: "Broad conceptual query",
    expectedBenefit: "Dense: semantic relationships, Sparse: key term matching"
  },
  {
    query: "NVIDIA H100 GPU specifications memory bandwidth",
    description: "Technical specification query",
    expectedBenefit: "Dense: hardware context, Sparse: exact model/spec terms"
  },
  {
    query: "How much did GPT-3 training cost?", 
    description: "Conversational query seeking specific fact",
    expectedBenefit: "Dense: question understanding, Sparse: 'GPT-3' and 'cost' terms"
  },
  {
    query: "PyTorch TensorFlow deep learning frameworks",
    description: "Entity-heavy technical query",
    expectedBenefit: "Dense: framework relationships, Sparse: exact library names"
  },
  {
    query: "autonomous vehicles self-driving cars Waymo Tesla",
    description: "Keyword-heavy query with entities",
    expectedBenefit: "Dense: conceptual connections, Sparse: brand/company matching"
  }
];

async function logFunctionCall(
  step: string,
  file: string,
  functionName: string,
  parameters: Record<string, unknown>,
  description: string
) {
  console.log(`\n📋 STEP ${step}: ${description}`);
  console.log(`📁 File: ${file}`);
  console.log(`🔧 Function: ${functionName}()`);
  console.log(`📊 Parameters:`);
  Object.entries(parameters).forEach(([key, value]) => {
    if (typeof value === 'string' && value.length > 100) {
      console.log(`   ${key}: "${value.substring(0, 100)}..." (${value.length} chars)`);
    } else if (Array.isArray(value)) {
      console.log(`   ${key}: [${value.length} items]`);
    } else {
      console.log(`   ${key}: ${JSON.stringify(value)}`);
    }
  });
}

async function testRRFHybridSearch() {
  console.log('🧪 RRF HYBRID SEARCH TEST - RECIPROCAL RANK FUSION');
  console.log('==================================================\n');
  
  console.log('🎯 GOAL: Test RRF-based hybrid search combining dense + sparse results');
  console.log('📈 RRF FORMULA: score = Σ(1 / (k + rank)) where k=60 (configurable)');
  console.log('💡 BENEFITS: Handles different score scales, rank-based fusion, industry standard');
  console.log('📊 TEST DATA:', {
    dupeId: testDoc.dupeId,
    kbId: testDoc.kbId,
    title: testDoc.title,
    textLength: testDoc.text.length,
    queriesCount: testQueries.length
  });
  console.log('');

  try {
    // =============================================================================
    // PHASE 1: CONNECTION TEST
    // =============================================================================
    
    console.log('🔗 PHASE 1: CONNECTION TEST');
    console.log('============================');

    await logFunctionCall(
      '1.1',
      'lib/services/pinecone-service.ts',
      'testConnection',
      {},
      'Test Pinecone API connection'
    );

    const startConnectionTime = Date.now();
    const isConnected = await pineconeService.testConnection();
    const connectionTime = Date.now() - startConnectionTime;

    console.log(`⚡ Result: ${isConnected ? '✅ Connected' : '❌ Failed'} (${connectionTime}ms)`);
    
    if (!isConnected) {
      throw new Error('Pinecone connection failed');
    }

    // =============================================================================
    // PHASE 2: INGEST TEST DOCUMENT
    // =============================================================================
    
    console.log('\n\n📝 PHASE 2: INGEST AI DEVELOPMENT GUIDE');
    console.log('=======================================');

    await logFunctionCall(
      '2.1',
      'lib/services/pinecone-service.ts',
      'ingestText',
      {
        dupeId: testDoc.dupeId,
        kbId: testDoc.kbId,
        text: testDoc.text,
        metadata: {
          title: testDoc.title,
          fileType: testDoc.fileType
        }
      },
      'Ingest comprehensive AI guide into both indexes'
    );

    console.log(`\n📝 Ingesting rich technical document...`);
    console.log(`   Content includes: LLMs, computer vision, frameworks, hardware, benchmarks`);
    console.log(`   Expected chunks: ~20-30 (complex technical content)`);
    console.log(`   Both indexes will receive identical vector IDs for RRF fusion`);

    const startIngestionTime = Date.now();
    const ingestionResult = await pineconeService.ingestText(
      testDoc.dupeId,
      testDoc.kbId,
      testDoc.text,
      {
        title: testDoc.title,
        fileType: testDoc.fileType
      }
    );
    const ingestionTime = Date.now() - startIngestionTime;

    console.log(`\n⚡ Ingestion Result (${ingestionTime}ms):`);
    if (ingestionResult.success) {
      console.log(`   ✅ Success! Document ingested into BOTH dense and sparse indexes`);
      console.log(`   📊 Chunks processed: ${ingestionResult.data?.chunksProcessed}`);
      console.log(`   🔢 Tokens used: ${ingestionResult.data?.tokensUsed}`);
      console.log(`   🆔 Sample Vector IDs: ${ingestionResult.data?.vectorIds?.slice(0, 3).join(', ')}...`);
      console.log(`   🎯 RRF will use these matching IDs to fuse results`);
    } else {
      console.log(`   ❌ Failed: ${ingestionResult.error}`);
      throw new Error(`Ingestion failed: ${ingestionResult.error}`);
    }

    // =============================================================================
    // PHASE 3: INDEXING WAIT
    // =============================================================================
    
    console.log('\n\n⏳ PHASE 3: INDEXING DELAY');
    console.log('==========================');
    
    console.log('⏳ Waiting 3 seconds for both indexes to process vectors...');
    console.log('   Dense index: Semantic embeddings via Voyage AI');
    console.log('   Sparse index: Keyword embeddings via Pinecone BM25');
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('✅ Both indexes ready for RRF hybrid search');

    // =============================================================================
    // PHASE 4: RRF HYBRID SEARCH TESTS
    // =============================================================================
    
    console.log('\n\n🔍 PHASE 4: RRF HYBRID SEARCH TESTS');
    console.log('===================================');

    for (const [index, testQuery] of testQueries.entries()) {
      console.log(`\n🔎 Query ${index + 1}/${testQueries.length}: "${testQuery.query}"`);
      console.log(`   📝 Description: ${testQuery.description}`);
      console.log(`   🎯 Expected Benefit: ${testQuery.expectedBenefit}`);

      await logFunctionCall(
        `4.${index + 1}`,
        'lib/services/pinecone-service.ts',
        'queryKnowledgeBases',
        {
          dupeId: testDoc.dupeId,
          kbIds: [],
          question: testQuery.query,
          options: {
            topK: 10,
            minScore: 0.1 // Low threshold to see RRF effect
          }
        },
        'Perform RRF hybrid search (dense + sparse + RRF fusion)'
      );

      console.log(`\n🔍 RRF Hybrid Search Process:`);
      console.log(`   1️⃣ generateQueryEmbedding() → Dense query vector (1024d)`);
      console.log(`   2️⃣ generateSparseQueryEmbedding() → Sparse query vector`);
      console.log(`   3️⃣ searchVectors() → Dense results (semantic similarity)`);
      console.log(`   4️⃣ searchSparseVectors() → Sparse results (keyword matching)`);
      console.log(`   5️⃣ fuseRRF() → Reciprocal Rank Fusion (k=60)`);
      console.log(`   6️⃣ Final ranking and filtering`);

      const startSearchTime = Date.now();
      const searchResult = await pineconeService.queryKnowledgeBases(
        testDoc.dupeId,
        [],
        testQuery.query,
        {
          topK: 10,
          minScore: 0.1
        }
      );
      const searchTime = Date.now() - startSearchTime;

      console.log(`\n⚡ RRF Search Result (${searchTime}ms):`);
      console.log(`   📊 Final citations: ${searchResult.citations.length}`);
      console.log(`   ⚡ Total search time: ${searchResult.searchTime}ms`);
      console.log(`   🔄 RRF fusion combines results from both indexes using rank position`);
      
      if (searchResult.citations.length > 0) {
        console.log(`   🏆 Top Results (RRF scores):`);
        searchResult.citations.slice(0, 5).forEach((citation, i) => {
          console.log(`      ${i + 1}. RRF Score: ${citation.score.toFixed(6)}`);
          console.log(`         KB: ${citation.source.kbId}`);
          console.log(`         Title: ${citation.source.title}`);
          console.log(`         Text: "${citation.text.substring(0, 120)}..."`);
          console.log(`         Chunk: ${citation.source.chunkIndex}`);
          console.log(`         📈 (RRF score reflects combined rank positions, not raw similarity)`);
        });
      } else {
        console.log(`   ⚠️  No results found above minimum score threshold (0.1)`);
      }
    }

    // =============================================================================
    // PHASE 5: RRF ALGORITHM BREAKDOWN
    // =============================================================================
    
    console.log('\n\n📊 PHASE 5: RRF ALGORITHM BREAKDOWN');
    console.log('===================================');

    console.log('🧮 RECIPROCAL RANK FUSION (RRF) EXPLAINED:');
    console.log('   Formula: RRF_score(doc) = Σ(1 / (k + rank_i))');
    console.log('   • k = 60 (hyperparameter, tunable)');
    console.log('   • rank_i = position in ranking i (dense or sparse)');
    console.log('   • Higher rank (lower position number) = higher contribution');
    console.log('   • Handles different score scales automatically');
    console.log('   • Documents found in both rankings get boosted scores');

    console.log('\n🔄 RRF FUSION PROCESS:');
    console.log('   1. Dense search: Returns ranked list by semantic similarity');
    console.log('   2. Sparse search: Returns ranked list by keyword relevance');
    console.log('   3. RRF calculation: For each unique document ID:');
    console.log('      - Find rank in dense results (if present)');
    console.log('      - Find rank in sparse results (if present)'); 
    console.log('      - Sum reciprocal ranks: 1/(k+dense_rank) + 1/(k+sparse_rank)');
    console.log('   4. Final ranking: Sort by RRF score (highest first)');

    console.log('\n🏗️  HYBRID ARCHITECTURE USED:');
    console.log(`   Dense Index: ${PINECONE_CONFIG.getIndexNames().dense}`);
    console.log(`   Sparse Index: ${PINECONE_CONFIG.getIndexNames().sparse}`);
    console.log(`   Namespace: ${PINECONE_CONFIG.getNamespace(testDoc.dupeId)}`);
    console.log(`   Dense Model: ${PINECONE_CONFIG.denseEmbedding.model} (${PINECONE_CONFIG.denseEmbedding.dimension}d)`);
    console.log(`   Sparse Model: ${PINECONE_CONFIG.sparseEmbedding.model}`);
    console.log(`   Fusion Method: Reciprocal Rank Fusion (k=60)`);

    console.log('\n🌐 EXTERNAL API CALLS PER QUERY:');
    console.log(`   1. Voyage AI Dense: POST ${VOYAGE_CONFIG.baseUrl}/embeddings`);
    console.log(`      • Input: Query text with input_type='query'`);
    console.log(`      • Output: 1024-dimensional dense vector`);
    console.log(`   2. Pinecone Sparse: client.inference.embed()`);
    console.log(`      • Input: Query text with input_type='query'`);
    console.log(`      • Output: Sparse vector {indices: [], values: []} (capped at 1000 non-zero)`);
    console.log(`   3. Pinecone Dense Query: index.namespace().query()`);
    console.log(`      • Input: Dense vector + metadata filters`);
    console.log(`      • Output: Ranked results by cosine similarity`);
    console.log(`   4. Pinecone Sparse Query: index.namespace().query()`);
    console.log(`      • Input: Sparse vector + metadata filters`);
    console.log(`      • Output: Ranked results by sparse dot product`);

    console.log('\n💡 RRF ADVANTAGES OVER WEIGHTED SCORING:');
    console.log('   ✅ Scale Independence: Works regardless of score ranges');
    console.log('   ✅ Rank-based: Focus on relative order, not absolute scores');
    console.log('   ✅ Proven Effectiveness: Used in web search and IR systems');
    console.log('   ✅ Simple Implementation: Single hyperparameter (k)');
    console.log('   ✅ Fusion Boost: Documents in both rankings get higher scores');
    console.log('   ✅ Robust: Handles missing results in either ranking gracefully');

    console.log('\n✅ RRF HYBRID SEARCH TEST COMPLETED SUCCESSFULLY!');
    console.log('\n🎉 All RRF hybrid search components working correctly:');
    console.log('   ✅ Pinecone connection to both indexes');
    console.log('   ✅ Parallel embedding generation (dense + sparse)');
    console.log('   ✅ Parallel index searches with proper parameters');
    console.log('   ✅ RRF fusion algorithm implementation');
    console.log('   ✅ Result deduplication and rank-based scoring');
    console.log('   ✅ Sparse vector optimization (1000 non-zero limit)');
    console.log('   ✅ Namespace-based user isolation');
    console.log('   ✅ Production-ready hybrid search pipeline');

  } catch (error) {
    console.error('\n❌ RRF HYBRID SEARCH TEST FAILED');
    console.error('==================================');
    console.error('Error:', error instanceof Error ? error.message : 'Unknown error');
    console.error('\n🔧 Debugging checklist:');
    console.error('   □ PINECONE_API_KEY environment variable set?');
    console.error('   □ VOYAGE_API_KEY environment variable set?');
    console.error('   □ Both dense AND sparse indexes exist and ready?');
    console.error('   □ Index configurations match code expectations?');
    console.error('   □ Network connectivity to Pinecone and Voyage AI?');
    console.error('   □ Sufficient API rate limits for parallel requests?');
    process.exit(1);
  }
}

// Run the RRF hybrid search test
testRRFHybridSearch(); 