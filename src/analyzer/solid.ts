import { GeminiClient } from './gemini';
import fs from 'fs-extra';
import path from 'path';

export async function analyzeSolid(filePaths: string[], geminiClient: GeminiClient): Promise<{ score: number, suggestions: string[] }> {
    // Read content of a few key files (e.g., up to 5 files)
    let codeContent = "";
    for (const filePath of filePaths.slice(0, 5)) { // Limit to 5 files to avoid token limits
        try {
             // Only read text files
             if (fs.statSync(filePath).size < 10000) { // Skip large files
                const content = await fs.readFile(filePath, 'utf-8');
                codeContent += `\n--- File: ${filePath} ---\n${content}\n`;
             }
        } catch (e) {
            console.warn(`Could not read file ${filePath}`);
        }
    }

    if (!codeContent) {
        return { score: 100, suggestions: ["No suitable code files found for SOLID analysis."] };
    }

    const prompt = `
    Analyze the following code snippets for adherence to SOLID principles (Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion).
    
    Code:
    ${codeContent}

    Provide a JSON response with:
    - score: A number between 0 and 100 representing the adherence to SOLID principles.
    - suggestions: An array of strings with specific improvements citing specific files/lines if possible.
    
    Format:
    \`\`\`json
    {
        "score": 80,
        "suggestions": ["Improvement for Single Responsibility in file X", "Dependency Injection in file Y"]
    }
    \`\`\`
    `;

     try {
        const responseText = await geminiClient.generateContent(prompt);
        const jsonMatch = responseText.match(/```json\n([\s\S]*?)\n```/) || responseText.match(/{[\s\S]*}/);
        const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[0] : responseText;
        
        const result = JSON.parse(jsonStr);
        return {
            score: result.score || 0,
            suggestions: result.suggestions || []
        };
    } catch (error) {
        console.error("Error analyzing SOLID principles:", error);
        return { score: 0, suggestions: ["Failed to analyze SOLID principles."] };
    }
}
