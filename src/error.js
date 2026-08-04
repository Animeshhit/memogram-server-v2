const ok = (data) => {
    return { success: true, data, error: null };
};

const fail = (errorCode, errorMessage, errorDetails) => {
    return {
        success: false,
        data: null,
        error: {
            code: errorCode,
            message: errorMessage,
            details: errorDetails,
        },
    };
};

export { ok, fail };
