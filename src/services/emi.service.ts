export const calculateEMI = (
    principal: number,
    interestRate: number,
    tenure: number
) => {

    if (principal <= 0 || interestRate < 0 || tenure <= 0) {
        throw new Error("Invalid loan details");
    }

    const principalPaise = Math.round(principal * 100);

    const interestPaise = Math.round(
        principalPaise * interestRate / 100
    );

    const totalPaise = principalPaise + interestPaise;

    const baseEMI = Math.floor(totalPaise / tenure);

    const remainder = totalPaise % tenure;

    const installments = Array.from(
        { length: tenure },
        (_, index) => (
            baseEMI + (index < remainder ? 1 : 0)
        )
    );

    return {
        principal: principalPaise,
        interest: interestPaise,
        total: totalPaise,
        installments
    };
};