# Operator console

[Operations](README.md) · [Documentation](../README.md)

How platform staff configure the operator record and read the operator console. It is for platform
staff and engineers. Hosted installation and releases belong in private
[Ledova/infra](https://github.com/Ledova/infra). The business tasks staff still perform, with their
procedures, are listed under [who does what](../business/README.md#who-does-what).

The operator record is a singleton for the platform operator organisation; staff accounts are people
working within their granted permissions. Neither makes an employee a company appointee.

## Operator configuration

Enter through `/admin/operators/operator/`, which creates the singleton if missing and opens the
console, with a link to `/admin/operators/operator/1/change/`; the change URL alone on a fresh
installation redirects to the admin index. `GET /api/operator/` also creates the row lazily, using
`OPERATOR_NAME`. The console needs the operator's view or change permission, as the configuration
page does; other staff get the admin's refusal and nothing is created. Adding the row by hand also
needs the add permission, and the row cannot be deleted.

| Admin section | Fields                                                  |
| ------------- | ------------------------------------------------------- |
| Identity      | `name`, `legal_name`, `abn`, `contact_email`, `website` |

The model normalises the ABN. Ledova holds no payment instructions: integrated AUD payments are
deferred
([9 October decision](../decisions.md#essential-registry-and-development-workflow-priority)), and
externally arranged capital is recorded by the company as an
[external allotment](../business/issuing-shares.md#external-investor-allotments). The settlement
fields that configured trading left with it on 8 December 2026
([planned](../business/trading.md#payments)).

## The operator console

The configuration health strip checks the operator's identity fields. The Company registers card
still names the operator as the keeper of each active company's register: a legacy label that
neither allocates the register nor decides who carries the section 168 obligation.

Next: [recovery](recovery.md), [configuration](configuration.md)
or [demo data](../getting-started.md#demo-data).
