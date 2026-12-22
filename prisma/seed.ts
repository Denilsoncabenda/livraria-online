
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

/**
 * Carrega variáveis de ambiente do `.env` local sem sobrescrever variáveis já definidas
 * (permite execução tanto via `npx prisma db seed` quanto via `npm run seed`).
 */
function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    return;
  }

  const content = fs.readFileSync(envPath, "utf-8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadLocalEnv();

const prisma = new PrismaClient();

/**
 * Sanitiza texto para PDF básico sem caracteres acentuados corrompidos
 */
function sanitizeForPdf(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\(\)]/g, "")
    .replace(/[^\x20-\x7E]/g, " ");
}

/**
 * Gera um arquivo PDF 1.4 binário válido e bonito com múltiplas páginas
 */
function generateValidPdf(title: string, author: string, pageCount: number): Buffer {
  const safeTitle = sanitizeForPdf(title);
  const safeAuthor = sanitizeForPdf(author);

  const objects: string[] = [];
  const addObj = (content: string) => {
    objects.push(content);
    return objects.length;
  };

  // Obj 1: Catalog
  addObj(`<< /Type /Catalog /Pages 2 0 R >>`);

  // Obj 2: Pages root (placeholder reservado para manter os IDs dos objectos alinhados)
  addObj("");
  const pageObjectIds: number[] = [];

  // Obj 3: Font Helvetica
  const fontObjId = addObj(
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`
  );

  for (let i = 1; i <= pageCount; i++) {
    const isCover = i === 1;

    let textContent = "";
    if (isCover) {
      textContent = [
        `BT`,
        `/F1 26 Tf 50 680 Td (${safeTitle}) Tj`,
        `0 -35 Td /F1 14 Tf (Autor: ${safeAuthor}) Tj`,
        `0 -30 Td /F1 11 Tf (Formato Digital Exclusivo - Livraria Online) Tj`,
        `0 -40 Td /F1 12 Tf (Sumario da Obra:) Tj`,
        `0 -25 Td /F1 10 Tf (- Capitulo 1: Fundamentos e Principios Iniciais) Tj`,
        `0 -20 Td /F1 10 Tf (- Capitulo 2: Metodologias e Melhores Praticas) Tj`,
        `0 -20 Td /F1 10 Tf (- Capitulo 3: Exemplos Praticos e Estudos de Caso) Tj`,
        `0 -20 Td /F1 10 Tf (- Capitulo 4: Conclusoes e Proximos Passos) Tj`,
        `0 -50 Td /F1 11 Tf (Use as setas do teclado para avancar as paginas da leitura.) Tj`,
        `ET`,
      ].join("\n");
    } else {
      textContent = [
        `BT`,
        `/F1 18 Tf 50 720 Td (${safeTitle}) Tj`,
        `0 -25 Td /F1 11 Tf (Autor: ${safeAuthor} | Pagina ${i} de ${pageCount}) Tj`,
        `0 -35 Td /F1 14 Tf (Capitulo ${Math.min(i, 10)}: Desenvolvimento do Conteudo) Tj`,
        `0 -25 Td /F1 11 Tf (Este e o texto da pagina ${i}. A leitura online permite acompanhar o progresso em tempo real.) Tj`,
        `0 -20 Td /F1 11 Tf (Todas as mudancas de pagina sao salvas automaticamente no seu banco de dados.) Tj`,
        `0 -20 Td /F1 11 Tf (Voce pode alternar para o Modo Noturno, Modo Sepia ou Modo Navegador na barra superior.) Tj`,
        `0 -30 Td /F1 10 Tf (Livraria Online - Plataforma Integrada de E-books em PDF e EPUB) Tj`,
        `ET`,
      ].join("\n");
    }

    const streamLength = Buffer.byteLength(textContent);
    const streamObjId = addObj(`<< /Length ${streamLength} >>\nstream\n${textContent}\nendstream`);
    const pageObjId = addObj(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${streamObjId} 0 R /Resources << /Font << /F1 ${fontObjId} 0 R >> >> >>`
    );
    pageObjectIds.push(pageObjId);
  }

  // Atualiza Obj 2
  const kidsStr = pageObjectIds.map((id) => `${id} 0 R`).join(" ");
  objects[1] = `<< /Type /Pages /Kids [${kidsStr}] /Count ${pageCount} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    const offsetStr = String(offsets[i]).padStart(10, "0");
    pdf += `${offsetStr} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "binary");
}

async function main() {
  console.log("🌱 Atualizando arquivos PDF e banco de dados...");

  const storagePath = path.join(process.cwd(), "storage", "books");
  if (!fs.existsSync(storagePath)) {
    fs.mkdirSync(storagePath, { recursive: true });
  }

  // 2. Livros de Demonstração
  const sampleBooks = [
    {
      title: "Clean Code: Boas Práticas e Arquitetura Limpa",
      author: "Robert C. Martin",
      category: "Tecnologia",
      price: 0,
      format: "PDF" as const,
      pages: 45,
      fileName: "clean-code.pdf",
      description:
        "Mesmo um código ruim pode funcionar. Mas se ele não for limpo, pode acabar com uma empresa de desenvolvimento. Este livro é indispensável para desenvolvedores de software, engenheiros e arquitetos que buscam excelência técnica.",
    },
    {
      title: "Dom Casmurro",
      author: "Machado de Assis",
      category: "Ficção",
      price: 0,
      format: "PDF" as const,
      pages: 80,
      fileName: "dom-casmurro.pdf",
      description:
        "Um dos maiores clássicos da literatura brasileira. Narrado pelo enigmático Bento Santiago (Bentinho), a história explora a obsessão, o ciúme e a dúvida eterna sobre a traição de Capitu com seu amigo Escobar.",
    },
    {
      title: "Inteligência Artificial na Prática Moderna",
      author: "Dra. Helena Vasconcelos",
      category: "Tecnologia",
      price: 49.9,
      format: "PDF" as const,
      pages: 60,
      fileName: "inteligencia-artificial.pdf",
      description:
        "Um guia definitivo sobre como implementar soluções com Modelos de Linguagem Grande (LLMs), aprendizado por reforço e visão computacional em projetos corporativos escaláveis de alta performance.",
    },
    {
      title: "Hábitos Atômicos e Alta Performance",
      author: "James Clear & Marcos Alencar",
      category: "Desenvolvimento Pessoal",
      price: 29.9,
      format: "PDF" as const,
      pages: 50,
      fileName: "habitos-atomicos.pdf",
      description:
        "Mudanças mínimas, resultados extraordinários. Descubra como pequenas rotinas diárias e hábitos estruturados de 1% geram impactos transformadores ao longo do tempo na carreira e nos negócios.",
    },
    {
      title: "A Arte da Guerra Estratégica",
      author: "Sun Tzu",
      category: "Filosofia",
      price: 0,
      format: "PDF" as const,
      pages: 35,
      fileName: "arte-da-guerra.pdf",
      description:
        "Tratado militar milenar cujos princípios de liderança, planejamento, tática e psicologia humana permanecem amplamente aplicados na administração moderna e no mundo dos negócios.",
    },
    {
      title: "Design System & Experiência do Usuário",
      author: "Mariana Siqueira",
      category: "Design",
      price: 39.5,
      format: "PDF" as const,
      pages: 55,
      fileName: "design-system.pdf",
      description:
        "Aprenda a construir tokens de design escaláveis, bibliotecas de componentes reutilizáveis e interfaces acessíveis de padrão mundial para aplicações web e mobile modernas.",
    },
  ];

  for (const b of sampleBooks) {
    const pdfPath = path.join(storagePath, b.fileName);
    if (fs.existsSync(pdfPath)) {
      console.log(` 📄 PDF existente preservado (não sobrescrito): "${b.fileName}"`);
    } else {
      const pdfBuffer = generateValidPdf(b.title, b.author, b.pages);
      fs.writeFileSync(pdfPath, pdfBuffer);
      console.log(` 📄 PDF de demonstração criado: "${b.fileName}"`);
    }

    // Limitação conhecida: `Book.title` não possui @unique no schema.prisma;
    // execuções concorrentes ou títulos renomeados manualmente podem gerar duplicados.
    const existing = await prisma.book.findFirst({
      where: { title: b.title },
    });

    if (existing) {
      await prisma.book.update({
        where: { id: existing.id },
        data: {
          author: b.author,
          category: b.category,
          price: b.price,
          format: b.format,
          pages: b.pages,
          fileUrl: b.fileName,
          description: b.description,
        },
      });
    } else {
      await prisma.book.create({
        data: {
          title: b.title,
          author: b.author,
          category: b.category,
          price: b.price,
          format: b.format,
          pages: b.pages,
          fileUrl: b.fileName,
          description: b.description,
        },
      });
    }

    console.log(` 📚 Registro sincronizado: "${b.title}"`);
  }

  console.log("✅ Seed dos livros de demonstração concluído com sucesso!");
}

main()
  .catch((e) => {
    console.error("❌ Erro ao executar seed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
