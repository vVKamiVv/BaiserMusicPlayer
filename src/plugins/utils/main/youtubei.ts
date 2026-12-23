import { Platform, type Types } from 'youtubei.js';

// youtubei.js ships no JavaScript evaluator, and deciphering stream URLs needs one
// https://ytjs.dev/guide/getting-started.html#providing-a-custom-javascript-interpreter
export const setupYoutubeiEvaluator = () => {
  Platform.shim.eval = (
    data: Types.BuildScriptResult,
    env: Record<string, Types.VMPrimative>,
  ) => {
    const properties = [];

    if (env.n) {
      properties.push(`n: exportedVars.nFunction("${env.n}")`);
    }

    if (env.sig) {
      properties.push(`sig: exportedVars.sigFunction("${env.sig}")`);
    }

    const code = `${data.output}\nreturn { ${properties.join(', ')} }`;

    // oxlint-disable-next-line typescript/no-unsafe-return,typescript/no-implied-eval,typescript/no-unsafe-call
    return new Function(code)();
  };
};
